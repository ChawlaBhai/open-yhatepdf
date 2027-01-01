const tools = [["Merge", "Join PDFs", "merge"], ["Split", "Pull pages out", "split"], ["Compress", "Make it smaller", "compress"], ["Sign", "Type, draw or photo", "sign"], ["Organize", "Move pages around", "organize"], ["Studio", "Do it all at once", "studio"]];
const open = path => chrome.tabs.create({ url: BASE + path });
for (const [name, what, id] of tools) {
  const button = document.createElement("button"), small = document.createElement("small");
  button.textContent = name; small.textContent = what; button.append(small); button.addEventListener("click", () => open(`/tools/${id}`)); document.querySelector("#tools").append(button);
}
document.querySelector("#all-tools").addEventListener("click", () => open("/tools"));
