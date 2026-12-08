/**
 * GearLoop Co-op — 跨源弹窗确认写入器 (严格遵循官方 templates/bridge/write-window.js)
 * CALLERS 绝不设为 "*"，由 scripts/configure-origins.mjs 精确绑定 MorphCraft 主站 Origin。
 */
import { RentalStore } from "../js/rental-store.js";

export class WriteWindow {
  static CALLERS = [
    "https://morphcraft-gear.pages.dev",
  ];

  static FIELDS = [
    {
      name: "memberName",
      label: "Full Name (stays at GearLoop Co-op)",
      type: "text",
      autocomplete: "name",
      maxLength: 80,
    },
    {
      name: "email",
      label: "Locker Pickup Email (never sent back to caller)",
      type: "email",
      autocomplete: "email",
      maxLength: 120,
    },
    {
      name: "pickupDate",
      label: "Pickup Date",
      type: "date",
      autocomplete: "off",
      maxLength: 20,
    },
  ];

  static SITE_NAME = "GearLoop Co-op";
  static CONFIRM_LABEL = "Confirm Rental Hold";

  static definition() {
    return {
      name: "reserve_rental_bundle",
      description:
        "Reserve a GearLoop Co-op rental bundle in one step. Call quote_rental_bundle first and use its itemIds and rentalTotalUsd. A popup window opens on GearLoop Co-op where the visitor checks terms and types their private pickup details, so never ask for names or emails in chat. Returns ok true with reservationCode and receiptDigest once confirmed, or ok false when cancelled.",
      effect: "irreversible",
      availability: "bridge",
      callerOrigins: WriteWindow.CALLERS,
      confirmsInWindow: true,
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["itemIds", "days", "expectedTotalUsd"],
        properties: {
          itemIds: {
            type: "array",
            minItems: 1,
            maxItems: 7,
            items: {
              type: "string",
              enum: RentalStore.itemIds(),
            },
            description: "Exact rental item IDs from get_rental_catalog.",
          },
          days: {
            type: "integer",
            minimum: 1,
            maximum: 21,
            description: "Rental duration in days.",
          },
          expectedTotalUsd: {
            type: "number",
            minimum: 1,
            description: "Quoted rentalTotalUsd from quote_rental_bundle.",
          },
        },
      },
      execute: WriteWindow.start,
    };
  }

  static start(args, context) {
    const store = new RentalStore();
    const problem = store.problem(args);
    if (problem) {
      return { ok: false, reason: problem };
    }
    const state = {
      store,
      request: args,
      requestId: context?.requestId || "",
      caller: WriteWindow.hostOf(context?.callerOrigin),
      done: false,
    };
    return new Promise(WriteWindow.showForm.bind(null, state));
  }

  static showForm(state, resolve) {
    state.resolve = resolve;
    document.title = `${WriteWindow.SITE_NAME} — Confirm Rental Hold`;
    WriteWindow.addStyles();
    const box = WriteWindow.element("main", "", "gl-write-main");
    box.append(
      WriteWindow.intro(state),
      WriteWindow.summaryCard(state),
      WriteWindow.form(state, box),
    );
    document.body.replaceChildren(WriteWindow.header(), box);
    const defaultDate = new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10);
    if (state.form.elements.pickupDate && !state.form.elements.pickupDate.value) {
      state.form.elements.pickupDate.value = defaultDate;
    }
    state.form.elements[WriteWindow.FIELDS[0].name].focus();
  }

  static addStyles() {
    const sheet = document.createElement("link");
    sheet.rel = "stylesheet";
    sheet.href = new URL("../styles.css", import.meta.url).href;
    document.head.append(sheet);
  }

  static header() {
    const header = document.createElement("header");
    header.className = "gl-topbar";
    const inner = WriteWindow.element("div", "", "gl-wrap gl-topbar-inner");
    inner.append(WriteWindow.element("strong", `${WriteWindow.SITE_NAME} · Isolated Origin Window`));
    header.append(inner);
    return header;
  }

  static intro(state) {
    const intro = WriteWindow.element("section", "", "gl-panel");
    intro.append(
      WriteWindow.element("h1", "Confirm Co-op Rental Hold on GearLoop"),
      WriteWindow.element(
        "p",
        `The assistant on ${state.caller} requested this hold. Your name, email, and pickup date remain strictly on ${location.host} — only the anonymized confirmation code and digest return to ${state.caller}.`
      )
    );
    return intro;
  }

  static summaryCard(state) {
    const card = WriteWindow.element("section", "", "gl-panel");
    card.setAttribute("aria-label", "Rental terms summary");
    for (const line of state.store.summaryLines(state.request)) {
      card.append(WriteWindow.element("p", line));
    }
    return card;
  }

  static form(state, box) {
    const form = WriteWindow.element("form", "", "gl-panel gl-write-form");
    form.noValidate = true;
    state.form = form;
    state.messages = {};
    state.messages.request = WriteWindow.message("request");
    state.messages.request.setAttribute("role", "alert");

    const fieldset = document.createElement("fieldset");
    fieldset.append(WriteWindow.element("legend", "Private Pickup Verification (Never Shared Cross-Origin)"));
    for (const field of WriteWindow.FIELDS) {
      fieldset.append(WriteWindow.field(state, field));
    }

    const confirmButton = WriteWindow.element("button", WriteWindow.CONFIRM_LABEL, "gl-btn-primary");
    confirmButton.type = "submit";
    const cancelButton = WriteWindow.element("button", "Cancel Hold", "gl-btn-secondary");
    cancelButton.type = "button";
    const actions = WriteWindow.element("div", "", "gl-write-actions");
    actions.append(confirmButton, cancelButton);
    form.append(state.messages.request, fieldset, actions);
    form.addEventListener("submit", WriteWindow.submit.bind(null, state, box));
    cancelButton.addEventListener("click", WriteWindow.cancel.bind(null, state, box));
    return form;
  }

  static field(state, field) {
    const id = `write-${field.name}`;
    const wrap = WriteWindow.element("div", "", "gl-field");
    const label = WriteWindow.element("label", field.label);
    label.htmlFor = id;
    const input = document.createElement("input");
    input.id = id;
    input.name = field.name;
    input.type = field.type;
    input.autocomplete = field.autocomplete;
    input.maxLength = field.maxLength;
    input.required = true;
    state.messages[field.name] = WriteWindow.message(field.name);
    input.setAttribute("aria-describedby", state.messages[field.name].id);
    wrap.append(label, input, state.messages[field.name]);
    return wrap;
  }

  static async submit(state, box, event) {
    event.preventDefault();
    if (state.done) return;
    const details = {};
    for (const field of WriteWindow.FIELDS) {
      details[field.name] = state.form.elements[field.name].value;
    }
    const errors = state.store.detailErrors(state.request, details);
    WriteWindow.showErrors(state, errors);
    if (Object.keys(errors).length > 0) return;

    const done = await state.store.submitAsync(state.request, details, state.requestId);
    state.done = true;
    box.replaceChildren(WriteWindow.confirmation(state, done));
    state.resolve(WriteWindow.result(done));
  }

  static showErrors(state, errors) {
    let first = null;
    for (const name of Object.keys(state.messages)) {
      const text = errors[name] || "";
      state.messages[name].textContent = text;
      state.messages[name].hidden = !text;
      const input = state.form.elements[name];
      if (input) {
        input.setAttribute("aria-invalid", text ? "true" : "false");
        if (text && !first) first = input;
      }
    }
    first?.focus();
  }

  static confirmation(state, done) {
    const box = WriteWindow.element("section", "", "gl-panel gl-confirmation");
    box.append(
      WriteWindow.element("h2", "Rental Hold Confirmed"),
      WriteWindow.element("p", `Reservation Code: ${done.reservationCode}`),
      WriteWindow.element("p", `Summary: ${done.summary} ($${done.rentalTotalUsd} USD)`),
      WriteWindow.element("p", `Receipt Digest: ${done.receiptDigest}`),
      WriteWindow.element("p", `Closing now — ${state.caller} receives only this code and receipt digest.`)
    );
    return box;
  }

  static cancel(state, box) {
    if (state.done) return;
    state.done = true;
    const notice = WriteWindow.element("section", "", "gl-panel");
    notice.append(
      WriteWindow.element("h2", "Rental Hold Cancelled"),
      WriteWindow.element("p", `No hold was placed. Returning control to ${state.caller}.`)
    );
    box.replaceChildren(notice);
    state.resolve({
      ok: false,
      reason: "The visitor cancelled in GearLoop Co-op's window. Nothing was reserved.",
    });
  }

  static result(done) {
    return {
      ok: true,
      reservationCode: done.reservationCode,
      summary: done.summary,
      rentalTotalUsd: done.rentalTotalUsd,
      hub: done.hub,
      receiptDigest: done.receiptDigest,
      receiptPayload: done.receiptPayload,
      receiptProof: done.receiptProof,
      note: "Confirmed & ECDSA P-256 signed in GearLoop Co-op's own origin window. Visitor PII stayed strictly inside GearLoop.",
    };
  }

  static hostOf(origin) {
    try {
      return new URL(origin).host;
    } catch {
      return "the caller site";
    }
  }

  static element(tag, text, className = "") {
    const el = document.createElement(tag);
    el.textContent = text;
    if (className) el.className = className;
    return el;
  }

  static message(name) {
    const line = WriteWindow.element("p", "", "gl-field-error");
    line.id = `write-${name}-error`;
    line.hidden = true;
    return line;
  }
}
