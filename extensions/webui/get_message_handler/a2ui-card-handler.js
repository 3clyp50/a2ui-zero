import { drawMessageDefault } from "/js/messages.js";

export default function registerCardHandler(extData) {
  if (extData?.type === "a2ui_card") extData.handler = log => drawMessageDefault({ ...log, kvps: null });
}
