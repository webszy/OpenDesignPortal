import { Icon } from "./icon/index.js";
import { Button } from "./button/index.js";
import { Dialog } from "./dialog/index.js";
import { TabBar, TabBarItem } from "./tabbar/index.js";

const elements = {
  "odp-icon": Icon,
  "odp-button": Button,
  "odp-dialog": Dialog,
  "odp-tabbar-item": TabBarItem,
  "odp-tabbar": TabBar,
};

for (const [name, implementation] of Object.entries(elements)) {
  const existing = customElements.get(name);
  if (existing && existing !== implementation) {
    throw new Error(`${name} already has another implementation. Load ${import.meta.url} in a separate document.`);
  }
}
for (const [name, implementation] of Object.entries(elements)) {
  if (!customElements.get(name)) customElements.define(name, implementation);
}
