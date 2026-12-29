import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getAuth, signInAnonymously } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { getDatabase, ref, onValue, push, set } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js";
import { firebaseConfig, ADMIN_UID } from "./firebase-config.js";

const app=initializeApp(firebaseConfig);
const auth=getAuth(app);
const db=getDatabase(app);
const $=id=>document.getElementById(id);
let selectedId=null, stopList=null, stopMessages=null, stopStatus=null, sessionsCache={};

function bubble(text,sender,timestamp){
  const el=document.createElement("div"); el.className="bubble "+(sender==="host"?"host":"visitor");
  const body=document.createElement("div"); body.textContent=text; el.appendChild(body);
  if(timestamp){const t=document.createElement("time");t.textContent=new Date(timestamp).toLocaleTimeString([],{hour:"2-digit",minute:"2-digit"});el.appendChild(t);}
  $("hostMessages").appendChild(el); $("hostMessages").scrollTop=$("hostMessages").scrollHeight;
}
function selectSession(id,meta){
  selectedId=id; $("selectedName").textContent=meta.alias||"Mysterious visitor";
  $("selectedMeta").textContent="Started "+new Date(meta.createdAt||Date.now()).toLocaleString();
  $("hostInput").disabled=false; $("hostSendForm").querySelector("button").disabled=false; $("revealBtn").disabled=false;$("stopChatBtn").disabled=false;
  document.querySelectorAll(".session-item").forEach(b=>b.classList.toggle("active",b.dataset.id===id));
  if(stopMessages)stopMessages();
  if(stopStatus)stopStatus();
  $("hostMessages").innerHTML="";
  stopStatus=onValue(ref(db,`sessions/${id}/status`),snap=>{
    const closed=snap.val()==="closed";
    $("hostInput").disabled=closed;
    $("hostSendForm").querySelector("button").disabled=closed;
    $("stopChatBtn").disabled=closed;
    $("hostStatus").textContent=closed?"This visitor has left. The chat is closed.":"Visitor is connected.";
  });
  stopMessages=onValue(ref(db,`sessions/${id}/messages`),snap=>{
    $("hostMessages").innerHTML="";
    const all=snap.val()||{};
    Object.values(all).sort((a,b)=>(a.createdAt||0)-(b.createdAt||0)).forEach(m=>bubble(m.text,m.sender,m.createdAt));
    if(!Object.keys(all).length)$("hostMessages").innerHTML='<p class="empty">No messages yet. Say hello!</p>';
  });
}
function watchSessions(){
  stopList=onValue(ref(db,"sessions"),snap=>{
    sessionsCache=snap.val()||{};
    const entries=Object.entries(sessionsCache).filter(([,v])=>v.meta).sort((a,b)=>(b[1].meta.createdAt||0)-(a[1].meta.createdAt||0));
    $("sessionList").innerHTML="";
    if(!entries.length)$("sessionList").innerHTML='<p class="subtle">No visitors yet. Share your website link.</p>';
    entries.forEach(([id,session])=>{
      const meta=session.meta,btn=document.createElement("button");
      btn.className="session-item"+(id===selectedId?" active":"");btn.dataset.id=id;
      const strong=document.createElement("strong");strong.textContent=meta.alias||"Mysterious visitor";
      const small=document.createElement("small");small.textContent=new Date(meta.createdAt||Date.now()).toLocaleString();
      btn.append(strong,small);btn.addEventListener("click",()=>selectSession(id,meta));$("sessionList").appendChild(btn);
    });
    if(selectedId&&sessionsCache[selectedId]?.meta)selectSession(selectedId,sessionsCache[selectedId].meta);
  });
}
async function boot(){
  try{
    const cred=await signInAnonymously(auth);
    const uid=cred.user.uid;
    if(ADMIN_UID==="PASTE_ADMIN_DEVICE_UID"||!ADMIN_UID){
      $("setupPanel").classList.remove("hidden");
      $("deviceUid").textContent=uid;
      $("adminState").textContent="One-time setup needed";
      $("copyUid").onclick=async()=>{await navigator.clipboard.writeText(uid);$("copyUid").textContent="Copied!";};
      return;
    }
    if(uid!==ADMIN_UID){
      $("adminState").textContent="Device ID changed. Re-copy the UID and update your rules.";
      $("setupPanel").classList.remove("hidden");$("deviceUid").textContent=uid;return;
    }
    $("adminState").textContent="Connected as host";
    $("dashboard").classList.remove("hidden");
    watchSessions();
  }catch(err){$("adminState").textContent="Could not connect. Check Firebase setup.";console.error(err);}
}
$("hostSendForm").addEventListener("submit",async e=>{
  e.preventDefault();const text=$("hostInput").value.trim();if(!text||!selectedId)return;
  $("hostInput").value="";
  try{await push(ref(db,`sessions/${selectedId}/messages`),{text,sender:"host",createdAt:Date.now()});}
  catch(err){$("hostStatus").textContent="Message failed. Check connection.";console.error(err);}
});
$("revealBtn").addEventListener("click",async()=>{
  if(!selectedId)return;
  const text="Tadaaaa! 🎉 It's me! I've been the person chatting with you all along. I made this little mystery to surprise you. ❤️";
  try{await push(ref(db,`sessions/${selectedId}/messages`),{text,sender:"host",createdAt:Date.now()});$("hostStatus").textContent="Your reveal was sent!";}
  catch(err){$("hostStatus").textContent="Couldn't send the reveal.";console.error(err);}
});

$("stopChatBtn").addEventListener("click",async()=>{
  if(!selectedId)return;
  const id=selectedId;
  $("stopChatBtn").disabled=true;
  $("hostStatus").textContent="Closing conversation…";
  try{
    await set(ref(db,"sessions/"+id+"/status"),"closed");
    $("hostStatus").textContent="You ended this conversation. The visitor has been disconnected.";
    $("hostInput").disabled=true;
    $("hostSendForm").querySelector("button").disabled=true;
    $("revealBtn").disabled=true;
  }catch(err){
    console.error(err);
    $("stopChatBtn").disabled=false;
    $("hostStatus").textContent="Could not close the chat. Check Firebase rules.";
  }
});
boot();
