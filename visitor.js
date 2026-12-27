import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getAuth, signInAnonymously } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { getDatabase, ref, push, set, onChildAdded, serverTimestamp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js";
import { firebaseConfig } from "./firebase-config.js";

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getDatabase(app);
const $ = id => document.getElementById(id);
let user = null, sessionRef = null, stopMessages = null, busy = false;

const aliases = ["QuietComet","GreenFirefly","MoonlitGuest","LittleOrbit","HiddenStar","SoftEcho","VelvetCloud","LuckyLeaf"];
const randomAlias = () => aliases[Math.floor(Math.random()*aliases.length)] + " #" + Math.floor(10+Math.random()*90);

function showError(message){
  $("landing").classList.add("hidden");
  $("chatPanel").classList.add("hidden");
  $("errorPanel").classList.remove("hidden");
  $("errorText").textContent = message;
}
function addBubble(text, who, timestamp){
  const el=document.createElement("div"); el.className="bubble "+who;
  const body=document.createElement("div"); body.textContent=text; el.appendChild(body);
  if(timestamp){const t=document.createElement("time");t.textContent=new Date(timestamp).toLocaleTimeString([],{hour:"2-digit",minute:"2-digit"});el.appendChild(t);}
  $("messages").appendChild(el); $("messages").scrollTop=$("messages").scrollHeight;
}
async function startNewChat(){
  if(stopMessages) stopMessages();
  $("messages").innerHTML="";
  $("messageInput").value="";
  $("connectionStatus").textContent="Connecting…";
  $("mysteryName").textContent=randomAlias();
  const newSession=push(ref(db,"sessions"));
  sessionRef=newSession;
  await set(ref(db,`sessions/${newSession.key}/meta`),{
    visitorUid:user.uid, alias:$("mysteryName").textContent, createdAt:Date.now(), state:"open"
  });
  const msgRef=ref(db,`sessions/${newSession.key}/messages`);
  stopMessages=onChildAdded(msgRef,snap=>{
    const m=snap.val();
    addBubble(m.text,m.sender==="visitor"?"visitor":"host",m.createdAt);
  });
  $("connectionStatus").textContent="Connected";
  addBubble("You're connected. Say hello!","system-note");
}
$("startBtn").addEventListener("click",async()=>{
  $("startBtn").disabled=true; $("landingStatus").textContent="Finding a connection…";
  try{
    const cred=await signInAnonymously(auth); user=cred.user;
    $("landing").classList.add("hidden"); $("chatPanel").classList.remove("hidden");
    await startNewChat();
  }catch(err){showError("Chat setup isn't complete yet. Please check the Firebase setup instructions.");console.error(err);}
});
$("sendForm").addEventListener("submit",async e=>{
  e.preventDefault(); const text=$("messageInput").value.trim();
  if(!text||!sessionRef||busy)return;
  busy=true; $("messageInput").value="";
  try{await push(ref(db,`sessions/${sessionRef.key}/messages`),{text,sender:"visitor",createdAt:Date.now()});}
  catch(err){$("connectionStatus").textContent="Message failed. Try again.";console.error(err);}
  finally{busy=false;}
});
$("newChatBtn").addEventListener("click",async()=>{
  $("newChatBtn").disabled=true;
  try{await startNewChat();}
  catch(err){$("connectionStatus").textContent="Couldn't start a new chat.";console.error(err);}
  finally{$("newChatBtn").disabled=false;}
});
