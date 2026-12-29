import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getAuth, signInAnonymously } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { getDatabase, ref, push, set, get, onValue, onChildAdded, runTransaction, onDisconnect, remove } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js";
import { firebaseConfig } from "./firebase-config.js";

const app=initializeApp(firebaseConfig), auth=getAuth(app), db=getDatabase(app);
const $=id=>document.getElementById(id);
let user=null, myQueueRef=null, roomId=null, stopQueue=null, stopMessages=null, stopRoomStatus=null, busy=false, fallbackTimer=null, closingRoom=false;
const aliases=["QuietComet","GreenFirefly","MoonlitGuest","LittleOrbit","HiddenStar","SoftEcho","VelvetCloud","LuckyLeaf"];
const alias=()=>aliases[Math.floor(Math.random()*aliases.length)]+" #"+Math.floor(10+Math.random()*90);
function error(message){$("landing").classList.remove("hidden");$("chatPanel").classList.add("hidden");$("landingStatus").textContent=message;$("startBtn").disabled=false;}
function bubble(text,who,time){const el=document.createElement("div");el.className="bubble "+who;const body=document.createElement("div");body.textContent=text;el.append(body);if(time){const t=document.createElement("time");t.textContent=new Date(time).toLocaleTimeString([],{hour:"2-digit",minute:"2-digit"});el.append(t);} $("messages").append(el);$("messages").scrollTop=$("messages").scrollHeight;}
function showRoom(id,otherAlias){
  if(fallbackTimer){clearTimeout(fallbackTimer);fallbackTimer=null;}
  roomId=id;closingRoom=false;
  $("landing").classList.add("hidden");$("chatPanel").classList.remove("hidden");
  $("mysteryName").textContent=otherAlias||"A stranger";
  $("connectionStatus").textContent="Stranger connected";
  $("messages").innerHTML="";
  if(stopMessages)stopMessages();
  if(stopRoomStatus)stopRoomStatus();
  stopMessages=onChildAdded(ref(db,`sessions/${id}/messages`),s=>{
    const m=s.val();
    bubble(m.text,m.senderUid===user.uid?"visitor":m.sender==="host"?"host":"host",m.createdAt);
  });
  stopRoomStatus=onValue(ref(db,`sessions/${id}/status`),snap=>{
    if(snap.val()==="closed" && !closingRoom) finishRoom("Stranger has left the chat.");
  });
  onDisconnect(ref(db,`sessions/${id}/status`)).set("closed");
  bubble("You have been randomly connected. Say hello!","system-note");
}
function finishRoom(message){
  if(closingRoom)return;
  closingRoom=true;
  if(stopMessages){stopMessages();stopMessages=null;}
  if(stopRoomStatus){stopRoomStatus();stopRoomStatus=null;}
  roomId=null;busy=false;
  $("messages").innerHTML="";
  $("chatPanel").classList.add("hidden");
  $("landing").classList.remove("hidden");
  $("startBtn").disabled=false;
  $("landingStatus").textContent=message;
}
async function joinQueue(){
  $("landingStatus").textContent="Looking for someone…";
  myQueueRef=push(ref(db,"waiting"));
  await set(myQueueRef,{uid:user.uid,alias:alias(),status:"waiting",createdAt:Date.now()});
  await onDisconnect(myQueueRef).remove();

  // If no other visitor matches within 15 seconds, create a private room
  // that the site owner can answer from the admin panel.
  fallbackTimer=setTimeout(async()=>{
    try{
      if(roomId)return;
      busy=true;
      const roomRef=push(ref(db,"sessions")), id=roomRef.key, myAlias=alias();
      const claim=await runTransaction(myQueueRef,current=>{
        if(!current||current.status!=="waiting")return;
        return {...current,status:"matched",roomId:id,partnerAlias:"A stranger"};
      });
      if(!claim.committed){busy=false;return;}
      if(stopQueue){stopQueue();stopQueue=null;}
      await set(ref(db,"sessions/"+id+"/meta"),{
        visitorUid:user.uid,
        alias:myAlias,
        createdAt:Date.now(),
        state:"open",
        source:"admin-fallback",
        participants:{[user.uid]:true},
        aliases:{[user.uid]:myAlias}
      });
      await set(ref(db,`sessions/${id}/status`),"open");
      showRoom(id,"A stranger");
      await remove(myQueueRef).catch(()=>{});
      busy=false;
    }catch(e){
      console.error(e);
      busy=false;
      $("landingStatus").textContent="Still looking for someone… Please wait or try again.";
    }
  },15000);

  onValue(myQueueRef, queueSnap=>{
    const mine=queueSnap.val();
    if(!mine || mine.status!=="matched" || !mine.roomId || roomId===mine.roomId)return;
    const metaRef=ref(db,"sessions/"+mine.roomId+"/meta");
    const stopMeta=onValue(metaRef, metaSnap=>{
      const meta=metaSnap.val();
      if(!meta || !meta.participants || meta.participants[user.uid]!==true)return;
      const otherUid=Object.keys(meta.participants).find(uid=>uid!==user.uid);
      showRoom(mine.roomId,meta.aliases?.[otherUid]||"A stranger");
      stopMeta();
    });
  });
  stopQueue=onValue(ref(db,"waiting"),async snap=>{
    if(roomId||busy)return;
    const all=snap.val()||{};
    const candidates=Object.entries(all).filter(([id,v])=>id!==myQueueRef.key&&v?.status==="waiting"&&v.uid&&v.uid!==user.uid).sort((a,b)=>(a[1].createdAt||0)-(b[1].createdAt||0));
    if(!candidates.length)return;
    busy=true;
    try{
      const [otherKey,other]=candidates[0], roomRef=push(ref(db,"sessions")), id=roomRef.key;
      const claim=await runTransaction(ref(db,"waiting/"+otherKey),current=>{
        if(!current||current.status!=="waiting"||current.uid===user.uid)return;
        return {...current,status:"matched",roomId:id,partnerAlias:alias()};
      });
      if(!claim.committed){busy=false;return;}
      const myAlias=alias();
      await set(ref(db,"sessions/"+id+"/meta"),{visitorUid:user.uid,alias:myAlias,createdAt:Date.now(),state:"open",participants:{[user.uid]:true,[other.uid]:true},aliases:{[user.uid]:myAlias,[other.uid]:other.alias}});
      await set(ref(db,`sessions/${id}/status`),"open");
      await set(myQueueRef,{uid:user.uid,alias:myAlias,status:"matched",roomId:id,partnerAlias:other.alias,createdAt:Date.now()});
      showRoom(id,other.alias);
      await remove(myQueueRef);await remove(ref(db,"waiting/"+otherKey));
    }catch(e){console.error(e);$("connectionStatus").textContent="Match failed. Press New chat.";busy=false;}
  });
}
async function start(){
  $("startBtn").disabled=true;$("landingStatus").textContent="Connecting…";
  try{const c=await signInAnonymously(auth);user=c.user;await joinQueue();}
  catch(e){console.error(e);error("Couldn't connect. Please check Firebase and try again.");}
}
$("startBtn").addEventListener("click",start);
$("sendForm").addEventListener("submit",async e=>{
  e.preventDefault();const value=$("messageInput").value.trim();if(!value||!roomId||busy)return;
  busy=true;$("messageInput").value="";
  try{await push(ref(db,"sessions/"+roomId+"/messages"),{text:value,sender:"visitor",senderUid:user.uid,createdAt:Date.now()});}
  catch(e){console.error(e);$("connectionStatus").textContent="Message failed. Try again.";}
  finally{busy=false;}
});
$("newChatBtn").addEventListener("click",async()=>{
  const oldRoom=roomId;
  if(fallbackTimer){clearTimeout(fallbackTimer);fallbackTimer=null;}
  if(oldRoom){
    closingRoom=true;
    await set(ref(db,`sessions/${oldRoom}/status`),"closed").catch(console.error);
  }
  if(stopQueue){stopQueue();stopQueue=null;}
  if(stopMessages){stopMessages();stopMessages=null;}
  if(stopRoomStatus){stopRoomStatus();stopRoomStatus=null;}
  if(myQueueRef)await remove(myQueueRef).catch(()=>{});
  roomId=null;myQueueRef=null;busy=false;closingRoom=false;
  $("messages").innerHTML="";$("chatPanel").classList.add("hidden");
  $("landing").classList.remove("hidden");$("startBtn").disabled=true;
  $("landingStatus").textContent="Finding a new stranger…";
  await joinQueue();
});
window.addEventListener("pagehide",()=>{
  if(roomId) set(ref(db,`sessions/${roomId}/status`),"closed").catch(()=>{});
  if(myQueueRef)remove(myQueueRef).catch(()=>{});
});
