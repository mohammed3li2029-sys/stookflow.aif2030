/* Pricing language follows the main application's explicit language parameter. */
const PRICING_LANG = (() => {
  const requested = new URLSearchParams(location.search).get('lang');
  if (requested === 'ar' || requested === 'en') return requested;
  try { return localStorage.getItem('stockflow_lang') === 'en' ? 'en' : 'ar'; } catch { return 'ar'; }
})();
const PRICING_EN = PRICING_LANG === 'en';
document.documentElement.lang = PRICING_LANG;
document.documentElement.dir = PRICING_EN ? 'ltr' : 'rtl';

const PRICING_TRANSLATIONS = Object.freeze({
  'التسعير': 'Pricing',
  'تسعير خزانات المحروقات': 'Fuel tank pricing',
  'تسعير الهياكل الحديدية': 'Steel structure pricing',
  'خزانات المحروقات': 'Fuel tanks',
  'الهياكل الحديدية': 'Steel structures',
  'نوع التسعير': 'Pricing type',
  'محرك تكلفة التصنيع': 'Fabrication cost calculator',
  'محرك تقدير الأوزان والتكلفة': 'Weight and cost calculator',
  'مواصفات الخزان': 'Tank specifications',
  'طول الجسم الأسطواني (متر)': 'Cylindrical shell length (m)',
  'قطر الخزان / الصحن': 'Tank / head diameter',
  'سماكة الجسم (مم)': 'Shell thickness (mm)',
  'سماكة الصحون (مم)': 'Head thickness (mm)',
  'عدد المناهل': 'Number of manholes',
  'عدد الصحون': 'Number of heads',
  'أسعار المواد الخام': 'Raw material prices',
  'طن صاج 2.80 (ريال)': '2.80 mm steel sheet (SAR / tonne)',
  'طن صاج 5.80 (ريال)': '5.80 mm steel sheet (SAR / tonne)',
  'طن صاج 6.80 (ريال)': '6.80 mm steel sheet (SAR / tonne)',
  'المنهل الواحد (ريال)': 'Price per manhole (SAR)',
  'هدر إضافي للصاج (%)': 'Additional sheet waste (%)',
  'أسعار الصاج افتراضية وليست عروض موردين مؤكدة.': 'Sheet prices are defaults, not confirmed supplier quotations.',
  'التصنيع والربحية': 'Fabrication and profitability',
  'العمالة والتصنيع (ريال)': 'Labour and fabrication (SAR)',
  'الدهان والملحقات والاختبار (ريال)': 'Painting, accessories and testing (SAR)',
  'هامش الربح من سعر البيع:': 'Profit margin on selling price:',
  'هامش الربح (%)': 'Profit margin (%)',
  'السعر المقترح:': 'Suggested price:',
  'الهدر المقترح:': 'Suggested waste:',
  'هامش الربح المقترح:': 'Suggested profit margin:',
  'الأسعار المقترحة للمتر المربع': 'Suggested prices per square metre',
  'ساندوتش بانل:': 'Sandwich panel:',
  'زنك صيني:': 'Chinese zinc sheet:',
  'زنك يونيكويل:': 'UNICOIL zinc sheet:',
  'أدخل سعر الطن': 'Enter price per tonne',
  'أدخل التكلفة': 'Enter cost',
  'معاينة الخزان': 'Tank preview',
  'معاينة الهيكل': 'Structure preview',
  'رسم توضيحي تفاعلي لخزان أسطواني': 'Interactive cylindrical tank illustration',
  'رسم توضيحي تفاعلي لهيكل حديدي': 'Interactive steel structure illustration',
  'مرّر على أجزاء الخزان أو على صفوف الجدول لربطها ببعض': 'Hover over tank parts or table rows to highlight them',
  'مرّر على أجزاء الهيكل أو على صفوف الجدول لربطها ببعض': 'Hover over structure parts or table rows to highlight them',
  'رسم توضيحي غير مطابق للمقياس الهندسي': 'Illustration, not to engineering scale',
  'رسم تخطيطي غير مطابق للمقياس الهندسي': 'Schematic, not to engineering scale',
  '✦ مساعد التسعير — تحليل آلي': '✦ Pricing assistant — automated analysis',
  'أبعاد الهيكل': 'Structure dimensions',
  'العرض بين الأعمدة (متر)': 'Span between columns (m)',
  'الطول الكلي (متر)': 'Overall length (m)',
  'ارتفاع الكتف (متر)': 'Eaves height (m)',
  'المسافة بين الإطارات (متر)': 'Frame spacing (m)',
  'السقف والتحميل': 'Roof and loading',
  'ميل السقف (%)': 'Roof slope (%)',
  'فئة الأحمال': 'Load category',
  'خفيف (مستودع بسيط)': 'Light (simple warehouse)',
  'عادي': 'Normal',
  'ثقيل (رافعة / رياح عالية)': 'Heavy (crane / high wind)',
  'المسافة بين برلنات السقف (متر)': 'Roof purlin spacing (m)',
  'المسافة بين أربطة الجدران (متر)': 'Wall girt spacing (m)',
  'الأسعار والتغطية': 'Prices and cladding',
  'طن الحديد الإنشائي (ريال)': 'Structural steel (SAR / tonne)',
  'هدر إضافي للحديد (%)': 'Additional steel waste (%)',
  'إضافة تغطية للسقف والجدران': 'Add roof and wall cladding',
  'نطاق التغطية': 'Cladding scope',
  'سقف فقط': 'Roof only',
  'سقف وجدران': 'Roof and walls',
  'بدون تغطية': 'No cladding',
  'تغطية:': 'Cladding:',
  'تغطية': 'Cladding',
  'سعر المتر المربع للتغطية (ريال)': 'Cladding price (SAR / m²)',
  'أسعار الحديد والتغطية افتراضية وليست عروض موردين مؤكدة.': 'Steel and cladding prices are defaults, not confirmed supplier quotations.',
  'التصنيع والدهان (ريال / طن)': 'Fabrication and painting (SAR / tonne)',
  'النقل والتركيب (ريال)': 'Transport and installation (SAR)',
  'إضافة ضريبة القيمة المضافة 15%': 'Add 15% VAT',
  'الضريبة': 'VAT',
  'كشف التكلفة': 'Cost breakdown',
  'عرض الكل': 'Show all',
  'عرض أقل': 'Show less',
  'المكوّن': 'Component',
  'التفاصيل': 'Details',
  'الوزن كجم': 'Weight (kg)',
  'التكلفة ر.س': 'Cost (SAR)',
  'الإجمالي': 'Total',
  'إجمالي التكلفة': 'Total cost',
  'الصفوف في الصفحة': 'Rows per page',
  'المزيد': 'More',
  'نسخ التسعير': 'Copy estimate',
  'تصدير CSV': 'Export CSV',
  'طباعة / PDF': 'Print / PDF',
  'إعادة ضبط': 'Reset',
  'تنزيل CSV': 'Download CSV',
  'السابق': 'Previous',
  'التالي': 'Next',
  'تمت إعادة الضبط': 'Reset complete',
  'راجع القيم المدخلة أولاً': 'Check the entered values first',
  'تم نسخ التسعير': 'Estimate copied',
  'تعذر النسخ؛ استخدم الطباعة': 'Could not copy; please use print',
  'تم النسخ': 'Copied',
  'تم تنزيل ملف CSV': 'CSV downloaded',
  'سعر البيع التقديري': 'Estimated selling price',
  'عدد الخزانات': 'Number of tanks',
  'عدد المباني': 'Number of buildings',
  'السعة الاسمية (للخزان)': 'Nominal capacity (per tank)',
  'وزن الصاج النظري': 'Theoretical sheet weight',
  'تكلفة اللتر': 'Cost per litre',
  'المساحة (للمبنى)': 'Area (per building)',
  'الوزن النظري': 'Theoretical weight',
  'سعر البيع للمتر المربع': 'Selling price per m²',
  'المواد': 'Materials',
  'التصنيع والملحقات': 'Fabrication and accessories',
  'الربح': 'Profit',
  'الحديد والتغطية': 'Steel and cladding',
  'التصنيع والتركيب': 'Fabrication and installation',
  'راجع القيم المدخلة قبل استخدام النتيجة.': 'Check the entered values before using the result.',
  'التسعير غير مكتمل: أدخل سعر طن صاج الجسم بسماكة': 'Incomplete estimate: enter the price per tonne for shell thickness',
  'التسعير غير مكتمل: أدخل سعر طن صاج الصحون بسماكة': 'Incomplete estimate: enter the price per tonne for head thickness',
  'التسعير غير مكتمل: أدخل تكاليف التصنيع والملحقات.': 'Incomplete estimate: enter fabrication and accessories costs.',
  'التسعير غير مكتمل: أدخل تكلفة التصنيع والتركيب.': 'Incomplete estimate: enter fabrication and installation costs.',
  'تقدير أولي: تحقق من أسعار الموردين والهدر الفعلي قبل الاعتماد.': 'Preliminary estimate: confirm supplier prices and actual waste before approval.',
  'تقدير أولي: الأوزان بمعاملات تقريبية، تحقق قبل الاعتماد.': 'Preliminary estimate: weights use approximate factors; verify before approval.',
  'جسم الخزان': 'Tank shell',
  'صحن أمامي': 'Front head',
  'صحن خلفي': 'Rear head',
  'هدر الصاج': 'Sheet waste',
  'المناهل': 'Manholes',
  'العمالة والتصنيع': 'Labour and fabrication',
  'الدهان والملحقات والاختبار': 'Painting, accessories and testing',
  'إدخال يدوي': 'Manual entry',
  'من وزن الصاج': 'of sheet weight',
  'الأعمدة الرئيسية': 'Main columns',
  'الرافترات (عوارض السقف)': 'Rafters (roof beams)',
  'الوصلات والبلاطات': 'Connections and plates',
  'برلنات السقف': 'Roof purlins',
  'أربطة الجدران': 'Wall girts',
  'التقوية والشدادات': 'Bracing and ties',
  'هدر الحديد': 'Steel waste',
  'تغطية السقف المائل': 'Sloped roof cladding',
  'تغطية الجدران والواجهات المثلثة': 'Wall and gable cladding',
  'غير مشمولة في التغطية': 'Not included in cladding',
  'التصنيع والدهان': 'Fabrication and painting',
  'النقل والتركيب': 'Transport and installation',
  'من وزن الإطارات': 'of frame weight',
  'من الباقي': 'of remaining steel',
  'من الوزن': 'of weight',
  'خزان': 'tank', 'مبنى': 'building', 'عمود': 'column', 'رافتر': 'rafter', 'صف': 'rows',
  'ريال': 'SAR', 'ر.س': 'SAR', 'كجم': 'kg', 'لتر': 'L', 'طن': 'tonne', 'م²': 'm²', 'مم': 'mm', 'م': 'm'
});
const pricingTranslationPattern = new RegExp('(?<![\\p{L}])(?:' + Object.keys(PRICING_TRANSLATIONS)
  .sort((a,b) => b.length-a.length).map(key => key.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')).join('|') + ')(?![\\p{L}])', 'gu');
function pricingText(value) {
  const text = String(value);
  if (!PRICING_EN) return text;
  const quantity = text.match(/^(\d+) (خزان|مبنى)$/u);
  if (quantity) return quantity[1] + ' ' + PRICING_TRANSLATIONS[quantity[2]] + (Number(quantity[1]) === 1 ? '' : 's');
  return text.replace(pricingTranslationPattern, key => PRICING_TRANSLATIONS[key]);
}
function localizePricingDOM(root=document.body) {
  if (!PRICING_EN) return;
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
    acceptNode: node => /[\u0600-\u06ff]/.test(node.nodeValue) && !['SCRIPT','STYLE','TEXTAREA'].includes(node.parentElement?.tagName)
      ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT
  });
  const nodes=[]; while(walker.nextNode()) nodes.push(walker.currentNode);
  nodes.forEach(node => { const translated=pricingText(node.nodeValue); if(translated!==node.nodeValue) node.nodeValue=translated; });
  root.querySelectorAll('[aria-label],[placeholder],[title]').forEach(element => {
    ['aria-label','placeholder','title'].forEach(attribute => {
      if(element.hasAttribute(attribute)) element.setAttribute(attribute,pricingText(element.getAttribute(attribute)));
    });
  });
}
