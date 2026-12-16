// Configuración pública de Supabase del proyecto ZOOMING.
const SUPABASE_URL = "https://emzjnqrgzobnnhwayfki.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_6N8FYoIMZWdGI4eRAtBw_dDcn3DfA";
const db = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

const $ = id => document.getElementById(id);
const say = (id, message) => $(id).textContent = message;

$("loginBtn").addEventListener("click", async () => {
  say("loginMsg", "Ingresando…");
  const {error} = await db.auth.signInWithPassword({email:$("email").value.trim(),password:$("password").value});
  if(error){say("loginMsg", error.message);return;}
  await showPanel();
});
$("logoutBtn").addEventListener("click", async()=>{await db.auth.signOut();$("panel").classList.add("hidden");$("loginCard").classList.remove("hidden");});
async function showPanel(){
  $("loginCard").classList.add("hidden");$("panel").classList.remove("hidden");await loadEvents();
}
async function loadEvents(){
  const {data,error}=await db.from("eventos").select("id,nombre,fecha,precio_foto").order("creado_en",{ascending:false});
  if(error){say("eventMsg","No se pudieron cargar los eventos: "+error.message);return;}
  $("eventSelect").innerHTML='<option value="">Seleccioná un evento</option>';
  $("eventList").innerHTML="";
  (data||[]).forEach(e=>{
    const opt=document.createElement("option");opt.value=e.id;opt.textContent=e.nombre+" · $"+e.precio_foto; $("eventSelect").appendChild(opt);
    const div=document.createElement("div");div.className="event";div.innerHTML=`<strong>${escapeHtml(e.nombre)}</strong><span class="hint">${e.fecha} · $${e.precio_foto} por foto</span>`;$("eventList").appendChild(div);
  });
}
function escapeHtml(s){return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
$("eventForm").addEventListener("submit",async ev=>{
  ev.preventDefault();say("eventMsg","Creando evento…");
  const payload={nombre:$("eventName").value.trim(),fecha:$("eventDate").value,precio_foto:Number($("photoPrice").value)};
  const {error}=await db.from("eventos").insert(payload);
  if(error){say("eventMsg","Error: "+error.message);return;}
  $("eventForm").reset();say("eventMsg","Evento creado.");await loadEvents();
});
function makePreview(file){
  return new Promise((resolve,reject)=>{
    const img=new Image(),url=URL.createObjectURL(file);
    img.onload=()=>{
      const max=1400,scale=Math.min(1,max/Math.max(img.width,img.height));
      const canvas=document.createElement("canvas");canvas.width=Math.round(img.width*scale);canvas.height=Math.round(img.height*scale);
      const ctx=canvas.getContext("2d");ctx.drawImage(img,0,0,canvas.width,canvas.height);
      ctx.save();ctx.globalAlpha=.42;ctx.fillStyle="#fff";ctx.strokeStyle="#111";ctx.lineWidth=1;ctx.font=`bold ${Math.max(22,canvas.width*.045)}px Arial`;ctx.textAlign="center";
      ctx.translate(canvas.width/2,canvas.height/2);ctx.rotate(-Math.PI/7);ctx.fillText("ZOOMING",0,0);ctx.restore();
      canvas.toBlob(blob=>{URL.revokeObjectURL(url);blob?resolve(blob):reject(new Error("No se pudo crear la vista previa"));},"image/jpeg",.78);
    };
    img.onerror=()=>{URL.revokeObjectURL(url);reject(new Error("No se pudo leer una imagen"));};img.src=url;
  });
}
$("uploadBtn").addEventListener("click",async()=>{
  const eventId=$("eventSelect").value,files=[...$("photos").files];
  if(!eventId){say("uploadMsg","Primero seleccioná un evento.");return;}
  if(!files.length){say("uploadMsg","Seleccioná una o más fotos.");return;}
  $("uploadBtn").disabled=true;
  try{
    for(let i=0;i<files.length;i++){
      const file=files[i],ext=(file.name.split(".").pop()||"jpg").toLowerCase().replace(/[^a-z0-9]/g,"");
      const id=crypto.randomUUID(),original=`${eventId}/${id}.${ext}`,preview=`${eventId}/${id}.jpg`;
      say("uploadMsg",`Procesando ${i+1} de ${files.length}: ${file.name}`);
      const previewBlob=await makePreview(file);
      const a=await db.storage.from("fotos-con-zoom").upload(original,file,{contentType:file.type,upsert:false});
      if(a.error)throw new Error("Bucket fotos-con-zoom: "+a.error.message);
      const b=await db.storage.from("vistas-con-zoom").upload(preview,previewBlob,{contentType:"image/jpeg",upsert:false});
      if(b.error)throw new Error("Bucket vistas-con-zoom: "+b.error.message);
      const c=await db.from("fotografias").insert({evento_id:eventId,archivo_original:original,archivo_vista_previa:preview});
      if(c.error)throw c.error;
    }
    say("uploadMsg",`¡Listo! Se subieron ${files.length} fotos.`);
    $("photos").value="";
  }catch(err){say("uploadMsg","No se pudo completar la carga: "+(err.message||String(err))+". Revisaremos los permisos para corregirlo.");}
  finally{$("uploadBtn").disabled=false;}
});
db.auth.getSession().then(({data})=>{if(data.session)showPanel();});
