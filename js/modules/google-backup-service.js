/* 中文備註：Google 硬碟備份服務。透過 Google Apps Script Web App 進行手動備份、還原與定期備份。 */
import { state, persistAll } from '../core/store.js';

function ensureGoogleBackupConfig(){
  if(!state.settings) state.settings = {};
  if(!state.settings.googleBackup){
    state.settings.googleBackup = {
      backupUrl: '',
      restoreUrl: '',
      autoBackupEnabled: false,
      autoBackupMinutes: 60,
      lastBackupAt: '',
      lastRestoreAt: '',
      lastBackupStatus: '尚未備份',
      lastRestoreStatus: '尚未還原'
    };
  }
  return state.settings.googleBackup;
}

export function getGoogleBackupConfig(){
  return ensureGoogleBackupConfig();
}

export function buildBackupPayload(){
  return {
    exportedAt: new Date().toISOString(),
    source: 'restaurant-pos',
    version: 'v2_1_13_google_backup',
    payload: {
      categories: state.categories,
      modules: state.modules,
      products: state.products,
      pendingProducts: state.pendingProducts,
      orders: state.orders,
      settings: state.settings,
      reports: state.reports
    }
  };
}

export async function backupToGoogle(){
  const cfg = ensureGoogleBackupConfig();
  if(!cfg.backupUrl){
    throw new Error('尚未設定 Google 硬碟備份網址');
  }

  const response = await fetch(cfg.backupUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify(buildBackupPayload())
  });

  if(!response.ok){
    throw new Error(`Google 硬碟備份失敗：HTTP ${response.status}`);
  }

  let result = {};
  try{
    result = await response.json();
  }catch(err){
    result = { ok: true };
  }

  cfg.lastBackupAt = new Date().toISOString();
  cfg.lastBackupStatus = result.message || '備份成功';
  persistAll();
  return result;
}

export async function restoreFromGoogle(){
  const cfg = ensureGoogleBackupConfig();
  const url = cfg.restoreUrl || cfg.backupUrl;
  if(!url){
    throw new Error('尚未設定 Google 硬碟還原網址');
  }

  const response = await fetch(url, { method: 'GET' });
  if(!response.ok){
    throw new Error(`Google 硬碟還原失敗：HTTP ${response.status}`);
  }

  const result = await response.json();
  const data = result.payload || result.data || result;

  if(!data || typeof data !== 'object'){
    throw new Error('還原資料格式不正確');
  }

  if(Array.isArray(data.categories)) state.categories = data.categories.includes('未分類') ? data.categories : ['未分類', ...data.categories];
  if(Array.isArray(data.modules)) state.modules = data.modules;
  if(Array.isArray(data.products)) state.products = data.products;
  if(Array.isArray(data.pendingProducts)) state.pendingProducts = data.pendingProducts;
  if(Array.isArray(data.orders)) state.orders = data.orders;
  if(data.settings) state.settings = data.settings;
  if(data.reports) state.reports = data.reports;

  const newCfg = ensureGoogleBackupConfig();
  newCfg.lastRestoreAt = new Date().toISOString();
  newCfg.lastRestoreStatus = result.message || '還原成功';

  persistAll();
  return result;
}

let autoBackupTimer = null;

export function startGoogleAutoBackup(){
  const cfg = ensureGoogleBackupConfig();
  stopGoogleAutoBackup();
  if(!cfg.autoBackupEnabled) return;
  const minutes = Math.max(5, Number(cfg.autoBackupMinutes || 60));
  autoBackupTimer = setInterval(async ()=>{
    try{
      await backupToGoogle();
      if(typeof window.refreshGoogleBackupPanel === 'function') window.refreshGoogleBackupPanel();
    }catch(err){
      cfg.lastBackupStatus = err.message || '自動備份失敗';
      persistAll();
      if(typeof window.refreshGoogleBackupPanel === 'function') window.refreshGoogleBackupPanel();
      console.error(err);
    }
  }, minutes * 60 * 1000);
}

export function stopGoogleAutoBackup(){
  if(autoBackupTimer){
    clearInterval(autoBackupTimer);
    autoBackupTimer = null;
  }
}