import express from 'express';
import {google} from 'googleapis';
import verifyToken from '../middleware/verifyToken.js';
const router=express.Router();
const STAGING='1fQQ9TD2y448ZRNWKdyitxzo2mo1BoPgsia2K5iF1e4w';
const key=v=>String(v??'').trim().toUpperCase();
function table(values, fields){
 const [header,...rows]=values||[]; if(!header) throw Error('Missing headers');
 const h=header.map(key); const cols=fields.map(f=>{const i=h.indexOf(key(f));if(i<0||i!==h.lastIndexOf(key(f)))throw Error('Invalid header: '+f);return i;});
 return rows.map(r=>Object.fromEntries(fields.map((f,i)=>[f,r[cols[i]]??'']))).filter(r=>key(r.Matric));
}
router.use(verifyToken,(req,res,next)=>{res.set('Cache-Control','no-store');if(req.user.role!=='admin')return res.sendStatus(403);if(process.env.SHEET_ID!==STAGING)return res.status(503).json({error:'Registry is staging only'});next();});
router.get('/',async(req,res)=>{try{
 const auth=new google.auth.GoogleAuth({credentials:JSON.parse(process.env.GOOGLE_SERVICE_ACCOUNT_JSON),scopes:['https://www.googleapis.com/auth/spreadsheets.readonly']});
 const api=google.sheets({version:'v4',auth:await auth.getClient()});
 const result=await api.spreadsheets.values.batchGet({spreadsheetId:STAGING,ranges:["'ALL_STUDENTS'!A:ZZ","'MasterTracking'!A:ZZ"],valueRenderOption:'FORMATTED_VALUE'});
 const [a,m]=result.data.valueRanges;
 const registry=table(a.values,['Matric','Student Name','Programme','Status','Study_Mode','Start Date','Completion_Date','Convocation_Year','Department','Main Supervisor','Source']);
 const master=table(m.values,['Matric','Department','Main Supervisor','Research_Title']);
 const index=new Map();for(const r of master){const id=key(r.Matric);if(index.has(id))throw Error('Duplicate MasterTracking matric');index.set(id,r);}
 const seen=new Set();const students=registry.map(r=>{const id=key(r.Matric);if(seen.has(id))throw Error('Duplicate registry matric');seen.add(id);const p=index.get(id);const research=key(r.Study_Mode).includes('PENYELIDIKAN')||key(r.Study_Mode)==='RESEARCH'||!!p;const department=p?.Department||r.Department;const supervisor=p?.['Main Supervisor']||r['Main Supervisor'];const missing=research&&key(r.Status)==='ACTIVE'?[...(!department?['Department']:[]),...(!supervisor?['Main Supervisor']:[]),...(!p?.Research_Title?['Research title']:[])]:[];return {matric:id,name:r['Student Name'],programme:r.Programme,status:r.Status,mode:r.Study_Mode,research,department,supervisor,start:r['Start Date'],completion:r.Completion_Date,convocation:r.Convocation_Year,source:r.Source,title:p?.Research_Title||'',missing};});
 res.json({students});
 }catch(e){console.error('Registry:',e.message);res.status(500).json({error:'Registry unavailable. Check sheet headers and staging permissions.'});}});
export default router;
