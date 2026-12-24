import { expect, it } from "vitest";
import { readFormFields, restoreFormFields } from "./form-draft";

it("restores ordinary fields without saving passwords or files", () => {
  const form = document.createElement("form");
  form.innerHTML = '<input id="name"><textarea id="note"></textarea><input type="checkbox" id="agree"><input type="password" value="secret"><input type="file">';
  const name = form.querySelector<HTMLInputElement>("#name")!;
  const note = form.querySelector<HTMLTextAreaElement>("#note")!;
  const agree = form.querySelector<HTMLInputElement>("#agree")!;
  name.value = "İş"; note.value = "Not"; agree.checked = true;
  const fields = readFormFields(form);
  expect(fields).toHaveLength(3);
  expect(JSON.stringify(fields)).not.toContain("secret");
  name.value = ""; note.value = ""; agree.checked = false;
  restoreFormFields(form, fields);
  expect([name.value, note.value, agree.checked]).toEqual(["İş", "Not", true]);
});
