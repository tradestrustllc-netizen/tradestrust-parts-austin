let ocrScript;
function loadOCR(){
 if(window.Tesseract)return Promise.resolve(window.Tesseract);
 if(ocrScript)return ocrScript;
 ocrScript=new Promise((resolve,reject)=>{
   const script=document.createElement('script');
   script.src='https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js';
   script.onload=()=>resolve(window.Tesseract);
   script.onerror=()=>{ocrScript=null;reject(new Error('OCR unavailable'))};
   document.head.append(script);
 });return ocrScript;
}
function timeout(work,ms,label){let timer;return Promise.race([work,new Promise((_,reject)=>{timer=setTimeout(()=>reject(new Error(label)),ms)})]).finally(()=>clearTimeout(timer))}
const labels={
 'moen-1222':'a cylindrical white and brass shower valve cartridge',
 'sure-vent':'a white plastic air admittance valve for a sink',
 'sharkbite-half':'a short straight brass pipe coupling with open ends',
 'fill-valve':'a tall toilet tank fill valve with a float',
 'kohler-canister':'a yellow flat rubber toilet seal ring',
 'fluidmaster-flapper':'a rubber toilet flapper with a chain',
 'delta-cartridge':'a grey plastic cylindrical shower mixing cartridge',
 'brasscraft-stop':'a small chrome angle shutoff valve with a handle',
 'expansion-tank':'a small metal water heater expansion tank',
 'elkay-strainer':'a round stainless steel kitchen sink basket strainer',
 'charlotte-tee':'a white plastic three way drain pipe tee'
};
async function previewData(file,preview){
 if(file.size>25*1024*1024)throw Error('Image exceeds 25 MB');
 const object=URL.createObjectURL(file);
 try{const img=new Image();img.src=object;await img.decode();const scale=Math.min(1,1500/Math.max(img.width,img.height));const canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(img.width*scale));canvas.height=Math.max(1,Math.round(img.height*scale));const ctx=canvas.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(img,0,0,canvas.width,canvas.height);const result=canvas.toDataURL('image/jpeg',.87);preview.src=result;preview.hidden=false;return result}finally{URL.revokeObjectURL(object)}
}
function fromText(text,parts,score){
 const clean=text.toLowerCase().replace(/[^a-z0-9]/g,'');
 return parts.map(p=>{const modelWords=[...p.keywords,...p.model.split(/\s+/)].map(s=>s.toLowerCase().replace(/[^a-z0-9]/g,'')).filter(s=>s.length>=4&&/\d/.test(s));const exact=modelWords.some(s=>clean.includes(s));const lines=text.split(/[\n,]+/).map(s=>s.trim()).filter(Boolean);const rating=Math.max(0,...lines.map(s=>score(p,s)));return {p,value:exact?120:rating}}).filter(x=>x.value>=14).sort((a,b)=>b.value-a.value);
}
let visualModel;
async function compareShape(image,parts){
 if(!visualModel){visualModel=import('https://cdn.jsdelivr.net/npm/@xenova/transformers@2.17.2/dist/transformers.min.js').then(async lib=>{
   lib.env.allowLocalModels=false;lib.env.backends.onnx.wasm.numThreads=1;
   return lib.pipeline('zero-shot-image-classification','Xenova/clip-vit-base-patch32',{quantized:true});
 }).catch(e=>{visualModel=null;throw e})}
 const classifier=await visualModel;const enabled=parts.filter(p=>labels[p.slug]);const predictions=await classifier(image,enabled.map(p=>labels[p.slug]));
 return predictions.slice(0,3).map(r=>enabled.find(p=>labels[p.slug]===r.label)).filter(Boolean);
}
export async function identify(file,{parts,score,showText,status,matches,preview}){
 preview.hidden=true;const image=await previewData(file,preview);
 let worker=null;let label='';
 try{status('Reading model numbers on this device…');const engine=await timeout(loadOCR(),8000,'OCR unavailable');
 worker=await timeout(engine.createWorker('eng',1,{workerPath:'https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/worker.min.js'}),22000,'OCR initialization timed out');
 const result=await timeout(worker.recognize(image),18000,'OCR timed out');label=(result.data?.text||'').trim();
 }catch{}finally{if(worker)await worker.terminate().catch(()=>{})}
 const candidates=fromText(label,parts,score);
 if(candidates.length){showText(candidates[0].p.model);matches(candidates.slice(0,3).map(x=>x.p));status('Possible matches from the label. Confirm the model before choosing a part.');return}
 if(label)showText(label.split(/\n+/).map(x=>x.trim()).filter(Boolean).slice(0,2).join(' ').slice(0,140));
 status('No clear model number. Comparing the shape on this device. The first model download may take a minute.');
 try{const options=await timeout(compareShape(image,parts),65000,'Visual matching timed out');matches(options);status('Possible shapes only. Confirm the part and model before checking suppliers.')}catch{status('Enter a model number or a short description below to search this photo manually.')}
}
