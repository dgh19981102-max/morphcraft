/**
 * Open Agentic Web <-> WebMCP 双向轻量适配桥 (Apache-2.0)
 *
 * 将符合 MVP Profile 0.3 的站点动作 (site-actions.js) 同步镜像暴露为 W3C/Chrome WebMCP
 * (`navigator.modelContext`) 标准工具；当浏览器暂未原生提供 `navigator.modelContext` 时，
 * 安装一个轻量、只读可观测且严格保留不可逆动作确认门控的 Polyfill，便于本地与评委真机调试。
 */

const WEBMCP_REGISTRY_SYMBOL = Symbol.for("morphcraft.webmcp.adapter");

export class WebMCPAdapter {
  /**
   * 构造或复用全局挂载的 WebMCP 适配器实例。
   * @param {object} [options] - 可选配置，如 confirmHandler、siteId。
   */
  constructor(options = {}) {
    this.siteId = options.siteId || "open-agentic-site";
    this.confirmHandler = options.confirmHandler || null;
    this.tools = new Map();
    this.invocations = [];
    this.nativeSupported = false;
    this.listeners = new Set();
  }

  /**
   * 确保浏览器或测试环境中存在符合 WebMCP 约定形状的 `navigator.modelContext`。
   * @param {object} [navObj] - 可选 navigator 对象（便于 Node 单元测试注入）。
   * @returns {{ native: boolean, modelContext: object }} 初始化状态。
   */
  install(navObj = typeof navigator !== "undefined" ? navigator : null) {
    if (!navObj) {
      return { native: false, modelContext: null };
    }
    if (navObj.modelContext && typeof navObj.modelContext.registerTool === "function") {
      this.nativeSupported = !navObj.modelContext.__morphcraftPolyfill;
      this.modelContext = navObj.modelContext;
      return { native: this.nativeSupported, modelContext: this.modelContext };
    }

    const adapter = this;
    const polyfill = {
      __morphcraftPolyfill: true,
      version: "0.3-compat",
      provideContext(contextInput) {
        if (Array.isArray(contextInput?.tools)) {
          for (const t of contextInput.tools) {
            this.registerTool(t);
          }
        }
      },
      registerTool(descriptor) {
        if (!descriptor || typeof descriptor.name !== "string") {
          throw new Error("WebMCP tool descriptor requires a string name.");
        }
        adapter.tools.set(descriptor.name, descriptor);
        adapter.#emit();
      },
      unregisterTool(name) {
        adapter.tools.delete(name);
        adapter.#emit();
      },
      clearContext() {
        adapter.tools.clear();
        adapter.#emit();
      },
      listTools() {
        return adapter.listTools();
      },
      async invokeTool(name, input = {}) {
        return adapter.invokeTool(name, input);
      },
    };

    try {
      Object.defineProperty(navObj, "modelContext", {
        value: polyfill,
        configurable: true,
        enumerable: true,
      });
    } catch {
      // 某些受限只读 navigator 环境降级挂载到 globalThis
      if (typeof globalThis !== "undefined") {
        globalThis.__webmcpModelContext = polyfill;
      }
    }

    this.nativeSupported = false;
    this.modelContext = polyfill;
    return { native: false, modelContext: polyfill };
  }

  /**
   * 包装 `actions.register(def)`：先透传给官方 nsDeploy 运行时，再同步注册到 WebMCP。
   * @param {object} actions - 运行时提供的 `{ register(definition) }` 门面对象。
   * @param {Function} [confirmHandler] - 不可逆操作确认回调，返回 Promise<boolean> 或 boolean。
   * @returns {object} 包装后的 actions 门面。
   */
  wrapActionRegistry(actions, confirmHandler = this.confirmHandler) {
    if (confirmHandler) {
      this.confirmHandler = confirmHandler;
    }
    this.install();
    const adapter = this;
    return {
      register(definition) {
        actions.register(definition);
        adapter.mirrorSiteAction(definition);
      },
    };
  }

  /**
   * 将单个站点动作定义转换为 WebMCP 工具描述符并注册。
   * @param {object} definition - 站点动作定义（含 name, description, effect, inputSchema, execute）。
   */
  mirrorSiteAction(definition) {
    if (!definition || !definition.name) return;
    const toolName = `webmcp_${definition.name}`;
    const descriptor = {
      name: toolName,
      sourceAction: definition.name,
      siteId: this.siteId,
      effect: definition.effect || "read",
      description: `[${definition.effect || "read"}] ${definition.description || ""}`.trim(),
      inputSchema: definition.inputSchema || { type: "object", properties: {} },
      annotations: {
        readOnlyHint: definition.effect === "read",
        destructiveHint: definition.effect === "irreversible",
        idempotentHint: definition.effect === "read",
        openWorldHint: false,
      },
      execute: async (input = {}) => this.invokeTool(toolName, input),
      _rawExecute: definition.execute,
    };

    this.tools.set(toolName, descriptor);
    if (this.modelContext && !this.modelContext.__morphcraftPolyfill) {
      try {
        this.modelContext.registerTool({
          name: descriptor.name,
          description: descriptor.description,
          inputSchema: descriptor.inputSchema,
          annotations: descriptor.annotations,
          execute: descriptor.execute,
        });
      } catch (err) {
        console.warn("Native navigator.modelContext.registerTool skipped:", err);
      }
    }
    this.#emit();
  }

  /**
   * 执行已镜像的 WebMCP 工具，严格遵守不可逆写操作的用户确认门控。
   * @param {string} name - 工具名（支持 webmcp_ 前缀或原始动作名）。
   * @param {object} input - 工具参数。
   * @returns {Promise<object>} 执行结果与 WebMCP 审计回执。
   */
  async invokeTool(name, input = {}) {
    const resolvedName = this.tools.has(name) ? name : `webmcp_${name}`;
    const tool = this.tools.get(resolvedName);
    if (!tool) {
      throw new Error(`Unknown WebMCP tool: ${name}`);
    }
    if (tool.effect === "irreversible") {
      const ok = this.confirmHandler
        ? await this.confirmHandler({
            action: tool.sourceAction,
            effect: tool.effect,
            arguments: input,
            origin: typeof location !== "undefined" ? location.origin : "local",
          })
        : false;
      if (!ok) {
        const cancelled = {
          ok: false,
          status: "cancelled",
          reason: "WebMCP irreversible action requires explicit visitor confirmation.",
        };
        this.invocations.unshift({
          tool: resolvedName,
          effect: tool.effect,
          status: "cancelled",
          at: new Date().toISOString(),
        });
        this.#emit();
        return cancelled;
      }
    }

    const result = await tool._rawExecute(input);
    this.invocations.unshift({
      tool: resolvedName,
      effect: tool.effect,
      status: result?.ok === false ? "refused" : "succeeded",
      at: new Date().toISOString(),
    });
    if (this.invocations.length > 30) {
      this.invocations.length = 30;
    }
    this.#emit();
    return result;
  }

  /**
   * 返回可序列化的工具清单（供 Protocol X-Ray 与测试检查）。
   * @returns {Array<object>} 工具元数据列表。
   */
  listTools() {
    return [...this.tools.values()].map((t) => ({
      name: t.name,
      sourceAction: t.sourceAction,
      siteId: t.siteId,
      effect: t.effect,
      description: t.description,
      inputSchema: t.inputSchema,
      annotations: t.annotations,
    }));
  }

  /**
   * 订阅工具注册或调用状态变更。
   * @param {Function} fn - 回调函数。
   * @returns {Function} 取消订阅函数。
   */
  subscribe(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  #emit() {
    for (const fn of this.listeners) {
      try {
        fn(this.listTools(), this.invocations);
      } catch {
        // 忽略 UI 监听异常
      }
    }
  }
}

/**
 * 获取当前上下文单例适配器。
 * @param {object} [options] - 初始化选项。
 * @returns {WebMCPAdapter} 全局适配器实例。
 */
export function getSharedWebMCPAdapter(options = {}) {
  if (!globalThis[WEBMCP_REGISTRY_SYMBOL]) {
    globalThis[WEBMCP_REGISTRY_SYMBOL] = new WebMCPAdapter(options);
  } else if (options.confirmHandler && !globalThis[WEBMCP_REGISTRY_SYMBOL].confirmHandler) {
    globalThis[WEBMCP_REGISTRY_SYMBOL].confirmHandler = options.confirmHandler;
  }
  return globalThis[WEBMCP_REGISTRY_SYMBOL];
}
