import express from 'express';
import jwt from 'jsonwebtoken';
import {google} from 'googleapis';
import verifyToken from '../middleware/verifyToken.js';
import {progress,thesis} from '../utils/hubScoring.js';
const router=express.Router();
const norm=v=>String(v??'').trim().toLowerCase();
const col=i=>{let s='';for(i++;i;i=Math.floor((i-1)/26))s=String.fromCharCode(65+(i-1)%26)+s;return s;};
const fail=(s)=>{throw Error(s);};
router.use(verifyToken,(req,res,next)=>{res.set('Cache-Control','no-store');if(!['admin','supervisor'].includes(req.user.role))return res.sendStatus(403);next();});
async function db(){const auth=new google.auth.GoogleAuth({credentials:JSON.parse(process.env.GOOGLE_SERVICE_ACCOUNT_JSON),scopes:['https://www.googleapis.com/auth/spreadsheets']});return google.sheets({version:'v4',auth:await auth.getClient()});}
async function read(api,tab){const r=await api.spreadsheets.values.get({spreadsheetId:process.env.SHEET_ID,range:`'${tab}'!A:ZZ`,valueRenderOption:'UNFORMATTED_VALUE'});const [h,...rows]=r.data.values||[];if(!h)fail('Missing tab '+tab);const headers=h.map(norm);const idx=k=>{const i=headers.indexOf(norm(k));if(i<0||headers.lastIndexOf(norm(k))!==i)fail('Missing or duplicate header '+k);return i;};return {rows:rows.map((r,i)=>({r,i:i+2,get:k=>r[idx(k)]??''})),idx};}
async function context(req){const api=await db(),master=await read(api,'MasterTracking'),a=await read(api,'ASSESSMENT_PLO');const students=master.rows.filter(r=>norm(r.get('Status'))==='active'&&(req.user.role==='admin'||norm(r.get("Main Supervisor's Email"))===norm(req.user.email)));return {api,a,students};}
const wrap=f=>async(req,res)=>{try{await f(req,res);}catch(e){console.error('Assessment hub:',e.message);res.status(400).json({error:e.code===403?'Google Sheets permission denied':e.code?'Assessment service unavailable':e.message});}};
router.get('/students',wrap(async(req,res)=>{const {students,a}=await context(req);res.json({role:req.user.role,students:students.map(s=>({matric:String(s.get('Matric')),name:s.get('Student Name'),programme:s.get('Programme'),instances:a.rows.filter(r=>String(r.get('Matric'))===String(s.get('Matric'))&&(/^PROGRESS_\d+$/.test(String(r.get('assessment_instance')))||(req.user.role==='admin'&&r.get('assessment_instance')==='THESIS'))).map(r=>({id:r.get('assessment_instance'),filled:r.get('PLO4')!==''||r.get('PLO8')!==''||r.get('PLO1')!==''}))}))});}));
router.post('/link',wrap(async(req,res)=>{if(req.user.role!=='admin')return res.sendStatus(403);const {students}=await context(req);const s=students.find(s=>String(s.get('Matric'))===String(req.body.matric));if(!s)fail('Unknown student');const email=norm(s.get("Main Supervisor's Email"));if(!email.includes('@'))fail('No email');const token=jwt.sign({purpose:'assessment-invite',supervisor:email},process.env.JWT_SECRET,{expiresIn:'7d',audience:'assessment-hub'});res.json({email,url:'https://ppbms.my/assessment-hub?invite='+encodeURIComponent(token)});}));
let busy=false;
router.post('/save',wrap(async(req,res)=>{if(busy)return res.status(409).json({error:'Another save is in progress; retry.'});busy=true;try{
 if(process.env.SHEET_ID!=='1fQQ9TD2y448ZRNWKdyitxzo2mo1BoPgsia2K5iF1e4w')fail('Staging spreadsheet required');
 if(process.env.ASSESSMENT_HUB_WRITE!=='true')fail('Writes disabled');
 const {matric,instance,scores,activity,invite}=req.body;const {api,a,students}=await context(req);const s=students.filter(s=>String(s.get('Matric'))===String(matric));if(s.length!==1)fail('Student mismatch');
 if(invite){const t=jwt.verify(invite,process.env.JWT_SECRET,{audience:'assessment-hub'});if(t.purpose!=='assessment-invite'||t.supervisor!==norm(req.user.email))fail('Invitation mismatch');}
 const target=a.rows.filter(r=>String(r.get('Matric'))===String(matric)&&r.get('assessment_instance')===instance);if(target.length!==1)fail('Assessment row mismatch');const r=target[0];
 let plo;if(/^PROGRESS_\d+$/.test(instance)){if(typeof activity!=='string'||!activity.trim()||activity.length>2000)fail('Activity required');if(req.user.role==='supervisor'&&r.get('PLO4')!==''&&r.get('PLO8')!=='')fail('Already submitted; contact BAA');plo=progress(scores);}else if(instance==='THESIS'&&req.user.role==='admin'){const p=norm(s[0].get('Programme'));const n=p.includes('doctor of philosophy')||p.includes('phd')?3:p.includes('master of science')?2:0;plo=thesis(scores,n,Number(process.env.HUB_THESIS_MAPPING));}else fail('Forbidden assessment');
 const fields={...Object.fromEntries(Object.entries(plo).filter(([,v])=>v!==null)),Assessment_Date:new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kuala_Lumpur',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date()),Assessed_By:req.user.email};if(!Object.values(plo).some(v=>v!==null))fail('No scores');
 const audit=await read(api,'HUB_AUDIT');const ar=audit.rows.length+2;const data=Object.entries(fields).map(([k,v])=>({range:`ASSESSMENT_PLO!${col(a.idx(k))}${r.i}`,values:[[v]]}));
 const record={Timestamp:new Date().toISOString(),Matric:String(matric),Instance:instance,Actor:req.user.email,Raw:JSON.stringify({scores,activity}),Previous:JSON.stringify(Object.fromEntries(Object.keys(fields).map(k=>[k,r.get(k)]))),New:JSON.stringify(fields)};
 for(const [k,v] of Object.entries(record))data.push({range:`HUB_AUDIT!${col(audit.idx(k))}${ar}`,values:[[v]]});
 await api.spreadsheets.values.batchUpdate({spreadsheetId:process.env.SHEET_ID,requestBody:{valueInputOption:'RAW',data}});res.json({saved:true,plo,final:'Pending verification of official FINAL calculation'});
 }finally{busy=false;}}));
export default router;
