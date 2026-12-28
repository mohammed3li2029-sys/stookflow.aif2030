const DRAWING_EN = (() => {
  const requested = new URLSearchParams(location.search).get('lang');
  if (requested === 'en' || requested === 'ar') return requested === 'en';
  try { return localStorage.getItem('stockflow_lang') === 'en'; } catch { return false; }
})();
document.documentElement.lang = DRAWING_EN ? 'en' : 'ar';
document.documentElement.dir = DRAWING_EN ? 'ltr' : 'rtl';

function localizeDrawingControls() {
  if (!DRAWING_EN) return;
  document.title = 'Tank drawing generator — Abu Duhair Iron Factory';
  const labels = {
    'إعدادات المخطط الهندسي (StockFlow)': 'Engineering drawing settings (StockFlow)',
    'بيانات العميل والمشروع': 'Customer and project details',
    'اسم العميل (CUSTOMER)': 'Customer name',
    'رقم المشروع (PROJECT NO.)': 'Project number',
    'عنوان المشروع (بعد السعة)': 'Project title (after capacity)',
    'التاريخ': 'Date',
    'تاريخ اليوم': 'Today',
    'رقم المخطط (DWG NO.)': 'Drawing number',
    'مقاسات الخزان (mm)': 'Tank dimensions (mm)',
    'الطول': 'Length',
    'القطر': 'Diameter',
    'سماكة الصاج': 'Sheet thickness',
    'بعد المنهول من اليسار': 'Manhole distance from the left',
    'إضافة منهل ثانٍ': 'Add a second manhole',
    'بعد المنهل الثاني من اليسار (mm)': 'Second manhole distance from the left (mm)',
    'عدد القواعد': 'Number of saddles',
    'بعد أول قاعدة من الحافة': 'First saddle distance from the edge',
    'عرض القاعدة': 'Saddle width',
    'لوح التقوية (PAD PLATE)': 'Reinforcement pad plate',
    'القيم المحسوبة (اتركها فارغة للحساب التلقائي)': 'Calculated values (leave blank to calculate automatically)',
    'السعة (لتر)': 'Capacity (L)',
    'وزن الخزان فارغاً (كجم)': 'Empty tank weight (kg)',
    'ملاحظة المنهول': 'Manhole note',
    'السطر الأول': 'First line',
    'السطر الثاني': 'Second line',
    'جدول المراجعة (REV 00)': 'Revision table (REV 00)',
    'خانة التوقيع (أسفل اللوحة)': 'Signatures (bottom of sheet)',
    'استبدال رمز الشعار بصورة (اختياري)': 'Replace logo with an image (optional)',
    'طباعة / حفظ PDF (A4 أفقي)': 'Print / Save PDF (A4 landscape)',
    'في نافذة الطباعة: الهوامش «بلا»، والمقياس 100%.': 'Print settings: no margins, scale 100%.'
  };
  const walker = document.createTreeWalker(document.querySelector('.sidebar'), NodeFilter.SHOW_TEXT);
  const nodes=[]; while(walker.nextNode()) nodes.push(walker.currentNode);
  nodes.forEach(node => {
    const key=node.nodeValue.trim();
    if (Object.hasOwn(labels,key)) node.nodeValue=node.nodeValue.replace(key,labels[key]);
  });
}
