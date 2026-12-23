const $ = (id) => document.getElementById(id);
let allPorts = [], allCommands = [];

async function loadData() {
  try {
    const [portResponse, commandResponse] = await Promise.all([fetch("/api/ports"), fetch("/api/commands")]);
    if (!portResponse.ok || !commandResponse.ok) throw new Error("Could not load learning data.");
    allPorts = await portResponse.json();
    allCommands = await commandResponse.json();
    $("port-count").textContent = allPorts.length;
    $("command-count").textContent = allCommands.length;
    renderPorts();
    renderCommands();
  } catch (error) {
    $("ports-body").innerHTML = `<tr><td colspan="4">${escapeHTML(error.message)}</td></tr>`;
    $("commands-list").textContent = error.message;
  }
}
function escapeHTML(value) {
  return String(value).replace(/[&<>"']/g, char => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[char]));
}
function renderPorts() {
  const search = $("port-search").value.toLowerCase();
  const protocol = $("protocol-filter").value;
  const filtered = allPorts.filter(item => {
    const matchesText = [item.port,item.protocol,item.service,item.purpose,item.category].join(" ").toLowerCase().includes(search);
    const matchesProtocol = protocol === "all" || item.protocol === protocol || (item.protocol === "TCP/UDP" && protocol !== "all");
    return matchesText && matchesProtocol;
  });
  $("ports-body").innerHTML = filtered.length ? filtered.map(p => `<tr><td>${p.port}</td><td>${escapeHTML(p.protocol)}</td><td>${escapeHTML(p.service)}</td><td>${escapeHTML(p.purpose)}</td></tr>`).join("") : '<tr><td colspan="4">No matching ports found.</td></tr>';
  $("port-result-count").textContent = `Showing ${filtered.length} of ${allPorts.length} ports`;
}
function renderCommands() {
  const search = $("command-search").value.toLowerCase();
  const platform = $("platform-filter").value;
  const filtered = allCommands.filter(c => [c.command,c.platform,c.purpose].join(" ").toLowerCase().includes(search) && (platform === "all" || c.platform.includes(platform)));
  $("commands-list").innerHTML = filtered.length ? filtered.map(c => `<article class="command-item"><code>${escapeHTML(c.command)}</code><p>${escapeHTML(c.purpose)}</p><span class="command-meta">${escapeHTML(c.platform)}</span></article>`).join("") : "No matching commands found.";
}
async function postJSON(url, body) {
  const response = await fetch(url, {method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)});
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || "Request failed.");
  return data;
}
$("check-ip-btn").addEventListener("click", async () => {
  const box = $("ip-result"); box.textContent = "Checking...";
  try {
    const data = await postJSON("/api/check-ip", {ip:$("ip-input").value});
    box.innerHTML = `<strong>Valid ${data.version}</strong><br>Address: ${escapeHTML(data.ip)}<br>Type: ${escapeHTML(data.type)}<br>Private: ${data.is_private ? "Yes" : "No"}<br>Globally routable: ${data.is_global ? "Yes" : "No"}`;
  } catch(e) { box.textContent = e.message; }
});
$("subnet-btn").addEventListener("click", async () => {
  const box = $("subnet-result"); box.textContent = "Calculating...";
  try {
    const d = await postJSON("/api/subnet", {network:$("subnet-input").value});
    box.innerHTML = `<strong>${escapeHTML(d.network)}</strong><br>IP version: ${d.version}<br>Prefix: /${d.prefix}<br>Netmask: ${escapeHTML(d.netmask)}<br>Broadcast: ${escapeHTML(d.broadcast)}<br>Total addresses: ${d.total_addresses}`;
  } catch(e) { box.textContent = e.message; }
});
$("dns-btn").addEventListener("click", async () => {
  const box = $("dns-result"); box.textContent = "Looking up...";
  try {
    const d = await postJSON("/api/dns", {domain:$("domain-input").value});
    box.innerHTML = `<strong>${escapeHTML(d.domain)}</strong><br>${d.addresses.map(escapeHTML).join("<br>")}`;
  } catch(e) { box.textContent = e.message; }
});
$("port-search").addEventListener("input", renderPorts);
$("protocol-filter").addEventListener("change", renderPorts);
$("command-search").addEventListener("input", renderCommands);
$("platform-filter").addEventListener("change", renderCommands);

const quiz = [
 {q:"Which port is commonly used by HTTPS?",a:["21","22","80","443"],correct:3,why:"HTTPS commonly uses TCP port 443."},
 {q:"Which address is the IPv4 loopback address?",a:["8.8.8.8","127.0.0.1","192.168.1.1","172.16.0.1"],correct:1,why:"127.0.0.1 refers to the local device."},
 {q:"Which protocol translates domain names into IP addresses?",a:["FTP","DNS","SSH","DHCP"],correct:1,why:"DNS resolves names such as example.com to IP addresses."},
 {q:"Which protocol is commonly used for secure remote terminal access?",a:["Telnet","HTTP","SSH","SMTP"],correct:2,why:"SSH provides encrypted remote command-line access."},
 {q:"Which port is commonly used by DNS?",a:["53","110","143","3389"],correct:0,why:"DNS commonly uses port 53 over UDP and TCP."}
];
let questionIndex = 0, score = 0, answered = false;
function showQuestion() {
  answered = false;
  const q = quiz[questionIndex];
  $("quiz-progress").textContent = `Question ${questionIndex+1} of ${quiz.length}`;
  $("progress-fill").style.width = `${((questionIndex+1)/quiz.length)*100}%`;
  $("question-text").textContent = q.q;
  $("quiz-feedback").textContent = "";
  $("next-question").disabled = true;
  $("next-question").textContent = questionIndex === quiz.length-1 ? "See result →" : "Next question →";
  $("answer-options").innerHTML = q.a.map((answer,i) => `<button class="answer-option" data-index="${i}">${String.fromCharCode(65+i)}. ${answer}</button>`).join("");
  document.querySelectorAll(".answer-option").forEach(button => button.addEventListener("click", () => chooseAnswer(Number(button.dataset.index))));
}
function chooseAnswer(choice) {
  if (answered) return;
  answered = true;
  const q = quiz[questionIndex];
  document.querySelectorAll(".answer-option").forEach((button,i) => {
    button.disabled = true;
    if (i === q.correct) button.classList.add("correct");
    else if (i === choice) button.classList.add("wrong");
  });
  if (choice === q.correct) { score++; $("quiz-feedback").textContent = "Correct! " + q.why; }
  else $("quiz-feedback").textContent = "Not quite. " + q.why;
  $("next-question").disabled = false;
}
$("next-question").addEventListener("click", () => {
  if (!answered) return;
  if (questionIndex < quiz.length-1) { questionIndex++; showQuestion(); }
  else {
    $("quiz-progress").textContent = "Quiz completed";
    $("question-text").textContent = `You scored ${score} out of ${quiz.length}!`;
    $("answer-options").innerHTML = `<p>${score >= 4 ? "Excellent work! Keep practising." : "Good effort. Review the learning sections and try again."}</p><button class="secondary-btn" id="restart-quiz">Try again</button>`;
    $("quiz-feedback").textContent = "";
    $("next-question").disabled = true;
    $("progress-fill").style.width = "100%";
    $("restart-quiz").addEventListener("click", () => {questionIndex=0;score=0;showQuestion();});
  }
});
$("theme-toggle").addEventListener("click", () => {
  const light = document.body.classList.toggle("light");
  $("theme-toggle").innerHTML = light ? "☾ <span>Dark mode</span>" : "☼ <span>Light mode</span>";
  localStorage.setItem("netlearn-theme", light ? "light" : "dark");
});
if (localStorage.getItem("netlearn-theme") === "light") {
  document.body.classList.add("light");
  $("theme-toggle").innerHTML = "☾ <span>Dark mode</span>";
}
document.querySelectorAll(".nav-link").forEach(link => link.addEventListener("click", () => {
  document.querySelectorAll(".nav-link").forEach(item => item.classList.remove("active"));
  link.classList.add("active");
  $("page-title").textContent = link.querySelector("span").textContent;
}));
loadData();
showQuestion();
