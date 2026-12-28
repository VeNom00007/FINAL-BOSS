"use strict";
const LS_DONE = "fb_done_v1";      // {dateISO: true}
const LS_REDO = "fb_redo_v1";      // {dateISO: "notes"}
const LS_THEME = "fb_theme_v1";

const state = { data:null, done:load(LS_DONE), redo:load(LS_REDO) };
function load(k){ try{ return JSON.parse(localStorage.getItem(k)) || {}; }catch(e){ return {}; } }
function save(k,v){ localStorage.setItem(k, JSON.stringify(v)); }
const esc = s => String(s==null?"":s).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));

const MONTHS = ["January","February","March","April","May","June","July","August","September","October","November","December"];
const fmtDate = iso => { const d=new Date(iso+"T00:00:00"); return `${MONTHS[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()}`; };
const monthKey = iso => iso.slice(0,7);
const phaseName = p => (p||"").split("|").slice(1).join("|").trim() || p || "—";
const phaseNum = p => (p||"").split("|")[0].trim();

// ---- init ----
fetch("plan.json").then(r=>r.json()).then(d=>{ state.data=d; boot(); })
  .catch(e=>{ document.getElementById("days").innerHTML="<p class='empty'>Could not load plan.json</p>"; });

function boot(){
  // theme
  const t = localStorage.getItem(LS_THEME) || "dark";
  document.documentElement.setAttribute("data-theme", t);
  document.getElementById("themeBtn").textContent = t==="dark"?"☀️":"🌙";

  buildFilters();
  renderDays();
  renderMilestones();
  renderRules();
  renderTable("resourcesTable", state.data.resources, {urlCol:2});
  renderTable("interviewTable", state.data.interview, {});
  wireTabs();
  wireControls();
  updateOverall();
}

// ---- tabs ----
function wireTabs(){
  document.querySelectorAll(".tab").forEach(btn=>{
    btn.addEventListener("click",()=>{
      document.querySelectorAll(".tab").forEach(b=>b.classList.remove("active"));
      document.querySelectorAll(".panel").forEach(p=>p.classList.remove("active"));
      btn.classList.add("active");
      document.getElementById(btn.dataset.tab).classList.add("active");
    });
  });
}

// ---- controls ----
function buildFilters(){
  const months=[...new Set(state.data.daily.map(d=>monthKey(d.date)))];
  const mSel=document.getElementById("monthFilter");
  mSel.innerHTML="<option value=''>All months</option>"+months.map(m=>{
    const d=new Date(m+"-01T00:00:00");
    return `<option value="${m}">${MONTHS[d.getMonth()]} ${d.getFullYear()}</option>`;
  }).join("");
  const phases=[...new Set(state.data.daily.map(d=>d.phase))];
  const pSel=document.getElementById("phaseFilter");
  pSel.innerHTML="<option value=''>All phases</option>"+phases.map(p=>`<option value="${esc(p)}">Phase ${esc(phaseNum(p))} — ${esc(phaseName(p))}</option>`).join("");
}
function wireControls(){
  ["search","monthFilter","phaseFilter","statusFilter"].forEach(id=>
    document.getElementById(id).addEventListener("input",renderDays));
  document.getElementById("todayOnly").addEventListener("change",renderDays);
  document.getElementById("themeBtn").addEventListener("click",()=>{
    const cur=document.documentElement.getAttribute("data-theme");
    const nxt=cur==="dark"?"light":"dark";
    document.documentElement.setAttribute("data-theme",nxt);
    localStorage.setItem(LS_THEME,nxt);
    document.getElementById("themeBtn").textContent=nxt==="dark"?"☀️":"🌙";
  });
  document.getElementById("resetBtn").addEventListener("click",()=>{
    if(confirm("Clear all check-offs and redo notes saved in this browser?")){
      state.done={}; state.redo={}; save(LS_DONE,{}); save(LS_REDO,{});
      renderDays(); updateOverall();
    }
  });
}

// ---- daily plan ----
function filteredDays(){
  const q=document.getElementById("search").value.toLowerCase().trim();
  const m=document.getElementById("monthFilter").value;
  const p=document.getElementById("phaseFilter").value;
  const st=document.getElementById("statusFilter").value;
  const upcoming=document.getElementById("todayOnly").checked;
  const today=new Date().toISOString().slice(0,10);
  return state.data.daily.filter(d=>{
    if(m && monthKey(d.date)!==m) return false;
    if(p && d.phase!==p) return false;
    if(st==="done" && !state.done[d.date]) return false;
    if(st==="todo" && state.done[d.date]) return false;
    if(upcoming && d.date<today) return false;
    if(q){
      const hay=(d.blocks.join(" ")+" "+d.output+" "+d.phase+" "+d.day).toLowerCase();
      if(!hay.includes(q)) return false;
    }
    return true;
  });
}

function renderDays(){
  const list=filteredDays();
  const wrap=document.getElementById("days");
  document.getElementById("emptyDays").hidden = list.length>0;
  wrap.innerHTML=list.map(dayCard).join("");
  // wire
  wrap.querySelectorAll(".day").forEach(el=>{
    const date=el.dataset.date;
    el.querySelector(".day-head").addEventListener("click",ev=>{
      if(ev.target.classList.contains("daycheck")) return;
      el.classList.toggle("open");
    });
    el.querySelector(".daycheck").addEventListener("change",e=>{
      if(e.target.checked) state.done[date]=true; else delete state.done[date];
      save(LS_DONE,state.done);
      el.classList.toggle("done",e.target.checked);
      updateOverall(); renderPhaseProgress();
    });
    const ta=el.querySelector(".redo textarea");
    if(ta) ta.addEventListener("input",e=>{
      const v=e.target.value;
      if(v.trim()) state.redo[date]=v; else delete state.redo[date];
      save(LS_REDO,state.redo);
    });
  });
  renderPhaseProgress();
}

function dayCard(d){
  const done=!!state.done[d.date];
  const blocks=d.blocks.map(b=>{
    const i=b.indexOf(":");
    const lead = i>0 && i<40 ? `<span class="lead">${esc(b.slice(0,i))}</span>${esc(b.slice(i))}` : esc(b);
    return `<div class="block">${lead}</div>`;
  }).join("");
  const redoVal=esc(state.redo[d.date]||"");
  return `<div class="day ${done?"done":""}" data-date="${d.date}">
    <div class="day-head">
      <input type="checkbox" class="daycheck" ${done?"checked":""} aria-label="Mark ${d.date} complete" title="Mark day complete">
      <div class="day-meta">
        <div class="day-date">${fmtDate(d.date)}<span class="dow">${esc(d.day)}</span></div>
        <div class="day-tags">
          <span class="pill phase">Phase ${esc(phaseNum(d.phase))} · ${esc(phaseName(d.phase))}</span>
          <span class="pill hrs">${esc(d.hours)}h</span>
        </div>
      </div>
      <span class="chev">▶</span>
    </div>
    <div class="day-body">
      ${blocks}
      ${d.output?`<p class="out"><b>Checkpoint:</b> ${esc(d.output)}</p>`:""}
      <div class="redo">
        <label>Redo / recall log</label>
        <textarea aria-label="Redo and recall log for ${d.date}" placeholder="Problem · independent? · hint? · time · key invariant · next redo date">${redoVal}</textarea>
        <div class="hint">${esc(d.redo||"Due redos first; then new work.")}</div>
      </div>
    </div>
  </div>`;
}

function renderPhaseProgress(){
  const byPhase={};
  state.data.daily.forEach(d=>{
    const k=d.phase; byPhase[k]=byPhase[k]||{t:0,done:0};
    byPhase[k].t++; if(state.done[d.date]) byPhase[k].done++;
  });
  document.getElementById("phaseProgress").innerHTML=Object.entries(byPhase).map(([k,v])=>{
    const pct=Math.round(v.done/v.t*100);
    return `<div class="pchip">Phase ${esc(phaseNum(k))} · ${esc(phaseName(k))} <b>${v.done}/${v.t}</b>
      <div class="bar"><span style="width:${pct}%"></span></div></div>`;
  }).join("");
}

function updateOverall(){
  const total=state.data.daily.length;
  const done=state.data.daily.filter(d=>state.done[d.date]).length;
  const pct=Math.round(done/total*100);
  document.getElementById("overall").innerHTML=`<b>${done}/${total}</b> days · ${pct}%`;
}

// ---- generic tables ----
function renderTable(id,tbl,opts){
  if(!tbl||!tbl.header){document.getElementById(id).innerHTML="";return;}
  const urlCol = opts.urlCol;
  const head="<tr>"+tbl.header.map(h=>`<th>${esc(h)}</th>`).join("")+"</tr>";
  const body=tbl.rows.map(r=>{
    const cells=tbl.header.map((_,i)=>{
      let v=r[i]!=null?r[i]:"";
      if(i===urlCol && /^https?:\/\//.test(v)) v=`<a href="${esc(v)}" target="_blank" rel="noopener">${esc(v)}</a>`;
      else v=esc(v);
      return `<td>${v}</td>`;
    }).join("");
    return `<tr>${cells}</tr>`;
  }).join("");
  document.getElementById(id).innerHTML=`<table><thead>${head}</thead><tbody>${body}</tbody></table>`;
}

function renderMilestones(){ renderTable("milestonesTable",state.data.milestones,{}); }

// ---- start here (mixed rows) ----
function renderRules(){
  const rows=state.data.startHere;
  let html="";
  let rulesBuf=[], kvBuf=[], title=null;
  const flushRules=()=>{ if(rulesBuf.length){ html+=`<div class="rulecard"><h3>Operating rules</h3>${rulesBuf.join("")}</div>`; rulesBuf=[]; } };
  const flushKv=()=>{ if(kvBuf.length){ html+=`<div class="rulecard">${title?`<h3>${esc(title)}</h3>`:""}${kvBuf.join("")}</div>`; kvBuf=[]; title=null; } };

  rows.forEach(r=>{
    const a=(r[0]||"").trim(), b=(r[1]||"").trim();
    const isHeading = a && !b && a.length<70 && a===a.toUpperCase();
    const isRule = /^\d+$/.test(a) && b;
    if(isHeading){ flushRules(); flushKv(); title=a; return; }
    if(isRule){ flushKv(); rulesBuf.push(`<div class="r"><span class="rn">${esc(a)}</span><span>${esc(b)}</span></div>`); return; }
    // key/value-ish
    flushRules();
    if(a||b){ kvBuf.push(`<div class="kv"><span class="k">${esc(a)}</span><span>${esc(b)}</span></div>`); }
  });
  flushRules(); flushKv();
  document.getElementById("rulesWrap").innerHTML=html;
}
