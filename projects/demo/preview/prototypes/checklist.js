const samples = [
  { title: "Review the product brief", meta: "10:30 AM · Work", priority: "High" },
  { title: "Buy groceries for dinner", meta: "5:00 PM · Home", priority: "Medium" },
  { title: "Call Mom", meta: "6:30 PM · Personal", priority: "Low" },
  { title: "Sketch the Daylist icon", meta: "Design", priority: "Medium" },
  { title: "Morning walk", meta: "7:15 AM · Personal", priority: "Low", done: true },
  { title: "Reply to Maya", meta: "8:40 AM · Work", priority: "Medium", done: true }
];

const list = document.querySelector(".stack");
const filters = document.querySelectorAll(".segment button");
const dialog = document.querySelector("#new-task");
const form = dialog.querySelector("form");
const title = form.querySelector("input");
const create = dialog.querySelector("#create");
let filter = "all";

function update() {
  const rows = [...list.children];
  const count = rows.filter(row => row.classList.contains("is-done")).length;
  document.querySelector(".progress-count").textContent = count + " of " + rows.length;
  document.querySelector(".bar span").style.width = (100 * count / rows.length) + "%";
  filters.forEach(button => {
    button.classList.toggle("is-on", button.value === filter);
    button.setAttribute("aria-pressed", button.value === filter);
  });
  for (const row of rows) {
    row.hidden = filter !== "all" && row.classList.contains("is-done") !== (filter === "completed");
  }
  document.querySelector("#empty").hidden = rows.some(row => !row.hidden);
}

function makeRow({ title, meta, priority, done = false }) {
  const row = document.querySelector("#row").content.firstElementChild.cloneNode(true);
  row.querySelector(".task-title").textContent = title;
  row.querySelector(".task-meta").textContent = meta;
  const badge = row.querySelector(".badge");
  badge.textContent = priority;
  badge.classList.add("badge-" + priority.toLowerCase());

  function setDone(value) {
    row.classList.toggle("is-done", value);
    row.querySelector(".check").classList.toggle("is-done", value);
    row.setAttribute("aria-pressed", value);
  }
  setDone(done);
  row.onclick = () => {
    setDone(!row.classList.contains("is-done"));
    update();
    if (row.hidden) document.querySelector('.segment [aria-pressed="true"]').focus();
  };
  return row;
}

function reset() {
  list.replaceChildren(...samples.map(makeRow));
  filter = "all";
  update();
}

filters.forEach(button => {
  button.onclick = () => {
    filter = button.value;
    update();
  };
});
document.querySelector("#reset").onclick = reset;
document.querySelector("#add").onclick = () => {
  form.reset();
  create.disabled = true;
  dialog.open();
};
title.oninput = () => { create.disabled = !title.value.trim(); };
create.onclick = () => form.requestSubmit();
form.onsubmit = event => {
  event.preventDefault();
  if (!title.value.trim()) return;
  list.prepend(makeRow({ title: title.value.trim(), meta: "Personal", priority: "Medium" }));
  filter = "all";
  update();
  dialog.close();
};
reset();
