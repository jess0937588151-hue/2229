/* 中文備註：js/pages/settings-page.js，此檔已加入中文說明，方便後續維護。 */
import { state, persistAll, seedDefaults } from '../core/store.js';
import { downloadFile } from '../core/utils.js';
import { buildCartPreviewOrder, printOrderLabels, printOrderReceipt, getPrintSettings } from '../modules/print-service.js';
import { backupToGoogle, getGoogleBackupConfig, restoreFromGoogle, startGoogleAutoBackup } from '../modules/google-backup-service.js';

export function initSettingsPage(){
  const printConfig = getPrintSettings();
  document.getElementById('printStoreName').value = printConfig.storeName || '';
  document.getElementById('printStorePhone').value = printConfig.storePhone || '';
  document.getElementById('printStoreAddress').value = printConfig.storeAddress || '';
  document.getElementById('printReceiptFooter').value = printConfig.receiptFooter || '';
  document.getElementById('printReceiptPaperWidth').value = printConfig.receiptPaperWidth || '58';
  document.getElementById('printLabelPaperWidth').value = Number(printConfig.labelPaperWidth || 60);
  document.getElementById('printLabelPaperHeight').value = Number(printConfig.labelPaperHeight || 40);
  document.getElementById('printReceiptFontSize').value = Number(printConfig.receiptFontSize || 12);
  document.getElementById('printLabelFontSize').value = Number(printConfig.labelFontSize || 12);
  document.getElementById('printReceiptOffsetX').value = Number(printConfig.receiptOffsetX || 0);
  document.getElementById('printReceiptOffsetY').value = Number(printConfig.receiptOffsetY || 0);
  document.getElementById('printLabelOffsetX').value = Number(printConfig.labelOffsetX || 0);
  document.getElementById('printLabelOffsetY').value = Number(printConfig.labelOffsetY || 0);
  document.getElementById('printKitchenCopies').value = Number(printConfig.kitchenCopies || 1);
  document.getElementById('printAutoCheckout').checked = !!printConfig.autoPrintCheckout;



const googleCfg = getGoogleBackupConfig();
document.getElementById('googleBackupUrl').value = googleCfg.backupUrl || '';
document.getElementById('googleRestoreUrl').value = googleCfg.restoreUrl || '';
document.getElementById('googleAutoBackupEnabled').checked = !!googleCfg.autoBackupEnabled;
document.getElementById('googleAutoBackupMinutes').value = Number(googleCfg.autoBackupMinutes || 60);

function renderGoogleBackupPanel(){
  const cfg = getGoogleBackupConfig();
  document.getElementById('googleBackupStatusBox').innerHTML =
    `最近備份：${cfg.lastBackupAt ? cfg.lastBackupAt.replace('T',' ').slice(0,16) : '無'}<br>` +
    `備份狀態：${cfg.lastBackupStatus || '無'}<br>` +
    `最近還原：${cfg.lastRestoreAt ? cfg.lastRestoreAt.replace('T',' ').slice(0,16) : '無'}<br>` +
    `還原狀態：${cfg.lastRestoreStatus || '無'}`;
}
window.refreshGoogleBackupPanel = renderGoogleBackupPanel;
renderGoogleBackupPanel();

document.getElementById('saveGoogleBackupSettingsBtn').onclick = ()=>{
  const cfg = getGoogleBackupConfig();
  cfg.backupUrl = document.getElementById('googleBackupUrl').value.trim();
  cfg.restoreUrl = document.getElementById('googleRestoreUrl').value.trim();
  cfg.autoBackupEnabled = document.getElementById('googleAutoBackupEnabled').checked;
  cfg.autoBackupMinutes = Math.max(5, Number(document.getElementById('googleAutoBackupMinutes').value || 60));
  persistAll();
  startGoogleAutoBackup();
  renderGoogleBackupPanel();
  alert('Google 硬碟設定已儲存');
};

document.getElementById('manualGoogleBackupBtn').onclick = async ()=>{
  try{
    const cfg = getGoogleBackupConfig();
    cfg.lastBackupStatus = '備份中...';
    persistAll();
    renderGoogleBackupPanel();
    await backupToGoogle();
    renderGoogleBackupPanel();
    alert('已完成 Google 硬碟備份');
  }catch(err){
    const cfg = getGoogleBackupConfig();
    cfg.lastBackupStatus = err.message || '備份失敗';
    persistAll();
    renderGoogleBackupPanel();
    alert(cfg.lastBackupStatus);
  }
};

document.getElementById('manualGoogleRestoreBtn').onclick = async ()=>{
  if(!confirm('確定要從 Google 硬碟還原？目前本機資料會被覆蓋。')) return;
  try{
    const cfg = getGoogleBackupConfig();
    cfg.lastRestoreStatus = '還原中...';
    persistAll();
    renderGoogleBackupPanel();
    await restoreFromGoogle();
    renderGoogleBackupPanel();
    window.refreshAllViews();
    alert('已完成 Google 硬碟還原');
  }catch(err){
    const cfg = getGoogleBackupConfig();
    cfg.lastRestoreStatus = err.message || '還原失敗';
    persistAll();
    renderGoogleBackupPanel();
    alert(cfg.lastRestoreStatus);
  }
};

  document.getElementById('exportJsonBtn').onclick = ()=>{
    downloadFile('pos-backup.json', JSON.stringify({
      categories: state.categories,
      modules: state.modules,
      products: state.products,
      orders: state.orders,
      settings: state.settings,
      reports: state.reports
    }, null, 2), 'application/json');
  };

  document.getElementById('importJsonInput').onchange = async (e)=>{
    const f = e.target.files[0];
    if(!f) return;
    try{
      const data = JSON.parse(await f.text());
      if(Array.isArray(data.categories)) state.categories = data.categories.includes('未分類') ? data.categories : ['未分類', ...data.categories];
      if(Array.isArray(data.modules)) state.modules = data.modules;
      if(Array.isArray(data.products)) state.products = data.products;
      if(Array.isArray(data.orders)) state.orders = data.orders;
      if(data.settings) state.settings = data.settings;
      if(data.reports) state.reports = data.reports;
      persistAll();
      window.refreshAllViews();
      alert('匯入成功');
    }catch(err){
      alert('匯入失敗');
    }
  };

  document.getElementById('seedDemoBtn').onclick = ()=>{
    seedDefaults();
    window.refreshAllViews();
    alert('已重建預設資料');
  };



  function buildPreviewOrderForSettings(){
    if(Array.isArray(state.cart) && state.cart.length){
      return buildCartPreviewOrder();
    }
    return {
      orderNo: 'PREVIEW-' + Date.now(),
      createdAt: new Date().toISOString(),
      orderType: '內用',
      tableNo: 'A1',
      paymentMethod: '現金',
      subtotal: 145,
      discountAmount: 0,
      total: 145,
      items: [
        {
          rowId: 'preview1',
          productId: 'preview1',
          name: '雞排',
          basePrice: 70,
          qty: 2,
          note: '不要切',
          selections: [
            { moduleName: '辣度', optionName: '小辣', price: 0 },
            { moduleName: '灑粉', optionName: '梅粉', price: 5 }
          ],
          extraPrice: 5
        }
      ]
    };
  }

  document.getElementById('previewReceiptPrintBtn').onclick = ()=>{
    printOrderReceipt(buildPreviewOrderForSettings(), 'customer');
  };

  document.getElementById('previewLabelPrintBtn').onclick = ()=>{
    printOrderLabels(buildPreviewOrderForSettings());
  };

  document.getElementById('savePrintSettingsBtn').onclick = ()=>{
    const cfg = getPrintSettings();
    cfg.storeName = document.getElementById('printStoreName').value.trim();
    cfg.storePhone = document.getElementById('printStorePhone').value.trim();
    cfg.storeAddress = document.getElementById('printStoreAddress').value.trim();
    cfg.receiptFooter = document.getElementById('printReceiptFooter').value.trim();
    cfg.receiptPaperWidth = document.getElementById('printReceiptPaperWidth').value || '58';
    cfg.labelPaperWidth = Number(document.getElementById('printLabelPaperWidth').value || 60);
    cfg.labelPaperHeight = Number(document.getElementById('printLabelPaperHeight').value || 40);
    cfg.receiptFontSize = Number(document.getElementById('printReceiptFontSize').value || 12);
    cfg.labelFontSize = Number(document.getElementById('printLabelFontSize').value || 12);
    cfg.receiptOffsetX = Number(document.getElementById('printReceiptOffsetX').value || 0);
    cfg.receiptOffsetY = Number(document.getElementById('printReceiptOffsetY').value || 0);
    cfg.labelOffsetX = Number(document.getElementById('printLabelOffsetX').value || 0);
    cfg.labelOffsetY = Number(document.getElementById('printLabelOffsetY').value || 0);
    cfg.kitchenCopies = Math.max(1, Number(document.getElementById('printKitchenCopies').value || 1));
    cfg.autoPrintCheckout = document.getElementById('printAutoCheckout').checked;
    persistAll();
    alert('列印設定已儲存');
  };
}
