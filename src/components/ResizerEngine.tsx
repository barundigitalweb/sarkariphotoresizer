import React, { useState, useEffect, useRef } from 'react';
import { EXAM_PRESETS } from '../lib/presets';
import { processImage, type ProcessImageResult, type ResizerMode } from '../lib/image-processor';
import { convertPdfPageToImageFile } from '../lib/pdf-renderer';
import CropModal from './CropModal';
import {
  Upload,
  Download,
  Image as ImageIcon,
  PenTool,
  CheckCircle2,
  AlertTriangle,
  RotateCcw,
  RotateCw,
  Sparkles,
  ShieldCheck,
  Settings,
  Calendar,
  User,
  Copy,
  ZoomIn,
  Check,
  Share2,
  ArrowRight,
  Star,
  Crop,
  FileText,
  Fingerprint,
  Globe,
  ExternalLink,
  Info
} from 'lucide-react';

export interface ResizerEngineProps {
  initialMode?: ResizerMode;
  initialPresetId?: string;
  initialAddDop?: boolean;
}

interface SubPreset {
  id: string;
  name: string;
  badge: string;
  w: number;
  h: number;
  min: number;
  max: number;
}

const DOC_PRESETS: SubPreset[] = [
  { id: 'doc-standard', name: 'SSC / UPSC / RRB Certificate PDF', badge: 'Standard', w: 1200, h: 1600, min: 100, max: 300 },
  { id: 'doc-nta', name: 'NTA NEET / JEE / CUET Category PDF', badge: '50-300K', w: 1200, h: 1600, min: 50, max: 300 },
  { id: 'doc-decl', name: 'IBPS / Banking Certificate & Decl. PDF', badge: '50-100K', w: 1000, h: 1400, min: 50, max: 100 },
  { id: 'doc-custom', name: 'Custom Document PDF Size', badge: 'Custom ⚙️', w: 1200, h: 1600, min: 50, max: 200 }
];

const THUMB_PRESETS: SubPreset[] = [
  { id: 'thumb-standard', name: 'IBPS / SSC / RRB Left Thumb (LTI)', badge: '10-50K', w: 240, h: 240, min: 10, max: 50 },
  { id: 'thumb-nta', name: 'NTA NEET / Teaching Thumb Impression', badge: '10-200K', w: 300, h: 300, min: 10, max: 200 },
  { id: 'thumb-police', name: 'State Police / Strict Compact Thumb', badge: '10-30K', w: 240, h: 240, min: 10, max: 30 }
];

const translations = {
  en: {
    selectTool: 'Select Resizer Tool',
    photoTab: 'Photo',
    sigTab: 'Signature',
    docTab: 'Doc to PDF',
    thumbTab: 'Thumb',
    targetExam: 'Target Exam',
    targetSpec: 'Select Target Preset',
    officialSpec: 'Official Spec',
    specHeader: 'Exact Size & Dimension Lock',
    widthPx: 'Width (Pixels)',
    heightPx: 'Height (Pixels)',
    minKb: 'Min Size (KB)',
    maxKb: 'Max Size (KB)',
    addDop: 'Add Name & Date of Photo (DOP)',
    candidateName: 'Candidate Full Name',
    photoDate: 'Date of Photograph (DD-MM-YYYY)',
    cleanBg: 'Auto-Clean Background & Shadows',
    cleanBgDesc: 'Removes paper shadows and yellow tints to output crisp dark ink on white.',
    cleanDocBg: 'Enhance B&W Document (Remove Shadows)',
    cleanDocBgDesc: 'Turn ON only for black-and-white scans with dark paper shadows (converts image to high-contrast B&W).',
    docStandardTitle: 'PDF Document Standard',
    docInfo: 'Converts certificate photo or existing PDF into compliant single-page PDF (100 - 300 KB).',
    uploadDocHeading: 'Upload Marksheet, Certificate or Document',
    uploadDocSub: 'Supports JPG, PNG photo or PDF document. Automatically resizes & locks to 100-300 KB PDF.',
    uploadThumbHeading: 'Upload Thumb Impression (LTI)',
    uploadThumbSub: 'Upload photo of your left thumb impression on clean white paper.',
    uploadHeading: (m: string) => `Upload ${m}`,
    uploadSub: 'Drag & drop image here, browse from device, or paste with Ctrl + V',
    chooseBtn: 'Choose File from Device',
    livePreview: 'Live Preview & Output',
    uploadDiffPhoto: 'Upload Different File',
    cropTool: 'Crop Tool',
    cropped: '✓ Cropped',
    reset: 'Reset',
    rotate: 'Rotate 90°',
    faceGuide: 'Face Guide',
    zoom: 'Zoom:',
    compressing: 'Compressing to exact KB...',
    readingPdf: 'Reading certificate from PDF...',
    pdfPreviewBadge: 'Single-Page PDF 1.4 Preview (Ready to Download)',
    original: 'Original:',
    newLabel: 'New:',
    sizeLabel: 'Size:',
    targetLabel: 'Target:',
    compliantMsg: '100% compliant & ready to upload to official exam portals.',
    outsideRangeMsg: 'Adjust Min/Max KB or dimensions if needed for your portal.',
    downloadBtn: (label: string, isPdf: boolean) => `Download Ready ${label} (${isPdf ? 'PDF' : 'JPG'})`,
    copyBtn: 'Copy Image',
    copiedBtn: 'Copied!',
    copyUnsupportedBtn: 'Copy Blocked (Use Download)',
    nextStepsHeading: 'Next Step: Upload directly to official recruitment portal:',
    ratingPrompt: 'How was your resizing experience?',
    ratingThankYou: 'Thank you for your rating! ⭐',
    ratingSub: 'Your rating helps keep this tool free & up-to-date for all applicants.',
    secureTitle: '100% Secure & On-Device Processing',
    secureDesc:
      'Your photos, signatures, and identity documents are processed completely inside your browser using local client-side Canvas memory. Nothing is ever uploaded to any cloud server.'
  },
  hi: {
    selectTool: 'अपलोड टूल चुनें',
    photoTab: 'फोटो',
    sigTab: 'हस्ताक्षर',
    docTab: 'दस्तावेज़ से PDF',
    thumbTab: 'अंगूठा',
    targetExam: 'परीक्षा चुनें',
    targetSpec: 'सही परीक्षा / प्रीसेट चुनें',
    officialSpec: 'आधिकारिक मानक',
    specHeader: 'परीक्षा साइज़ और कस्टम सेटिंग',
    widthPx: 'चौड़ाई (Pixels)',
    heightPx: 'ऊंचाई (Pixels)',
    minKb: 'न्यूनतम KB',
    maxKb: 'अधिकतम KB',
    addDop: 'नाम और फोटो की तारीख (DOP) जोड़ें',
    candidateName: 'उम्मीदवार का पूरा नाम',
    photoDate: 'फोटो खींचने की तारीख (DD-MM-YYYY)',
    cleanBg: 'बैकग्राउंड और छाया साफ करें',
    cleanBgDesc: 'मोबाइल कैमरे की छाया व पीलापन हटाकर सफेद कागज पर गहरी स्याही आउटपुट देता है।',
    cleanDocBg: 'B&W दस्तावेज़ साफ़ करें (छाया हटाएं)',
    cleanDocBgDesc: 'केवल ब्लैक-एंड-व्हाइट स्कैन की छाया हटाने के लिए चालू करें (रंगीन मार्कशीट के लिए बंद रखें)।',
    docStandardTitle: 'PDF दस्तावेज़ मानक',
    docInfo: 'प्रमाणपत्र की फोटो या PDF फ़ाइल को मानक सिंगल-पेज 100 - 300 KB PDF में बदलता है।',
    uploadDocHeading: 'मार्कशीट, प्रमाणपत्र या दस्तावेज़ अपलोड करें',
    uploadDocSub: 'फोटो (JPG, PNG) या PDF फ़ाइल दोनों समर्थित हैं। स्वतः 100-300 KB PDF में बदल जाएगी।',
    uploadThumbHeading: 'अंगूठे का निशान (LTI) अपलोड करें',
    uploadThumbSub: 'सफेद कागज पर लगे अंगूठे के निशान की फोटो अपलोड करें।',
    uploadHeading: (m: string) => `${m} अपलोड करें`,
    uploadSub: 'यहाँ फ़ाइल खींचकर डालें, डिवाइस से चुनें, या Ctrl + V से पेस्ट करें',
    chooseBtn: 'डिवाइस से फ़ाइल चुनें',
    livePreview: 'लाइव प्रीव्यू और आउटपुट',
    uploadDiffPhoto: 'दूसरी फ़ाइल चुनें',
    cropTool: 'क्रॉप टूल (Crop)',
    cropped: '✓ क्रॉप्ड',
    reset: 'रीसेट',
    rotate: '90° घुमाएं',
    faceGuide: 'चेहरा गाइड',
    zoom: 'ज़ूम:',
    compressing: 'सटीक KB में कंप्रेस हो रहा है...',
    readingPdf: 'PDF दस्तावेज़ पढ़ा जा रहा है...',
    pdfPreviewBadge: 'सिंगल-पेज PDF 1.4 प्रीव्यू (डाउनलोड के लिए तैयार)',
    original: 'मूल:',
    newLabel: 'नया:',
    sizeLabel: 'साइज़:',
    targetLabel: 'लक्ष्य:',
    compliantMsg: '100% सरकारी भर्ती पोर्टल के नियमों के अनुसार तैयार।',
    outsideRangeMsg: 'यदि आवश्यक हो तो ऊपर Min/Max KB या पिक्सेल साइज़ बदलें।',
    downloadBtn: (label: string, isPdf: boolean) => `तैयार ${label} डाउनलोड करें (${isPdf ? 'PDF' : 'JPG'})`,
    copyBtn: 'कॉपी करें',
    copiedBtn: 'कॉपी हो गया!',
    copyUnsupportedBtn: 'कॉपी ब्लॉक (डाउनलोड करें)',
    nextStepsHeading: 'अगला कदम: आधिकारिक भर्ती पोर्टल पर अपलोड करें:',
    ratingPrompt: 'आपका अनुभव कैसा रहा?',
    ratingThankYou: 'रेटिंग के लिए धन्यवाद! ⭐',
    ratingSub: 'आपकी प्रतिक्रिया से यह टूल सभी छात्रों के लिए हमेशा मुफ्त बना रहता है।',
    secureTitle: '100% सुरक्षित व ऑन-डिवाइस प्रोसेसिंग',
    secureDesc:
      'आपकी फोटो, हस्ताक्षर और दस्तावेज़ पूरी तरह आपके ब्राउज़र की लोकल मेमोरी में प्रोसेस होते हैं। कोई भी फ़ाइल किसी सर्वर पर अपलोड नहीं होती।'
  }
};

function clampInt(val: string, fallback: number, min: number, max: number): number {
  const n = parseInt(val, 10);
  if (Number.isNaN(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}

export default function ResizerEngine({
  initialMode = 'photo',
  initialPresetId = 'ssc',
  initialAddDop
}: ResizerEngineProps = {}) {
  const [lang, setLang] = useState<'en' | 'hi'>('en');
  const t = translations[lang];

  const [mode, setMode] = useState<ResizerMode>(initialMode);
  const [selectedPresetId, setSelectedPresetId] = useState<string>(initialPresetId);
  const [selectedDocPresetId, setSelectedDocPresetId] = useState<string>('doc-standard');
  const [selectedThumbPresetId, setSelectedThumbPresetId] = useState<string>('thumb-standard');

  const [file, setFile] = useState<File | null>(null);
  const [originalFile, setOriginalFile] = useState<File | null>(null);
  const [isCropModalOpen, setIsCropModalOpen] = useState<boolean>(false);
  const [isCropped, setIsCropped] = useState<boolean>(false);
  const [showFaceGuidePreview, setShowFaceGuidePreview] = useState<boolean>(false);
  const [isProcessing, setIsProcessing] = useState<boolean>(false);
  const [loadingMsg, setLoadingMsg] = useState<string>('');
  const [noticeMsg, setNoticeMsg] = useState<string>('');
  const [result, setResult] = useState<ProcessImageResult | null>(null);
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [copyStatus, setCopyStatus] = useState<'idle' | 'copied' | 'unsupported'>('idle');

  const currentPreset = EXAM_PRESETS.find((p) => p.id === selectedPresetId) || EXAM_PRESETS[0];

  const getInitialConfig = () => {
    const preset = EXAM_PRESETS.find((p) => p.id === initialPresetId) || EXAM_PRESETS[0];
    if (initialMode === 'signature') return { w: preset.signature.widthPx, h: preset.signature.heightPx, min: preset.signature.minKb, max: preset.signature.maxKb };
    if (initialMode === 'document') return { w: 1200, h: 1600, min: 100, max: 300 };
    if (initialMode === 'thumb') return { w: 240, h: 240, min: 10, max: 50 };
    return { w: preset.photo.widthPx, h: preset.photo.heightPx, min: preset.photo.minKb, max: preset.photo.maxKb };
  };
  const init = getInitialConfig();

  // String inputs allow smooth typing/backspacing on mobile keyboards while numeric values drive Canvas
  const [widthInput, setWidthInput] = useState<string>(String(init.w));
  const [heightInput, setHeightInput] = useState<string>(String(init.h));
  const [minKbInput, setMinKbInput] = useState<string>(String(init.min));
  const [maxKbInput, setMaxKbInput] = useState<string>(String(init.max));

  const targetWidth = clampInt(widthInput, init.w, 50, 3000);
  const targetHeight = clampInt(heightInput, init.h, 50, 3000);
  const minKb = clampInt(minKbInput, init.min, 1, 5000);
  const maxKb = Math.max(minKb, clampInt(maxKbInput, init.max, 1, 5000));

  const [rotation, setRotation] = useState<number>(0);
  const [zoom, setZoom] = useState<number>(1.0);

  const [addDop, setAddDop] = useState<boolean>(
    initialAddDop !== undefined
      ? initialAddDop
      : Boolean(initialMode === 'photo' && currentPreset.photo.requiresDop)
  );
  const [candidateName, setCandidateName] = useState<string>('');
  const [photoDate, setPhotoDate] = useState<string>(() => {
    const d = new Date();
    const dd = String(d.getDate()).padStart(2, '0');
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const yyyy = d.getFullYear();
    return `${dd}-${mm}-${yyyy}`;
  });

  // Separate cleaners: Signature & Thumb auto-clean ON by default; Document B&W enhance OFF by default
  const [cleanSignature, setCleanSignature] = useState<boolean>(true);
  const [cleanDocument, setCleanDocument] = useState<boolean>(false);

  // Hydrate rating inside useEffect to prevent React SSR hydration mismatch
  const [userRating, setUserRating] = useState<number>(0);
  const [ratingSubmitted, setRatingSubmitted] = useState<boolean>(false);

  useEffect(() => {
    try {
      const saved = localStorage.getItem('spr_user_rating');
      if (saved) {
        setUserRating(Number(saved) || 0);
        setRatingSubmitted(true);
      }
    } catch {
      // localStorage blocked
    }
  }, []);

  const handleRate = (stars: number) => {
    setUserRating(stars);
    setRatingSubmitted(true);
    try {
      localStorage.setItem('spr_user_rating', String(stars));
      (window as any).gtag?.('event', 'user_rating', { rating: stars, mode });
    } catch {
      // Ignore storage/gtag errors
    }
  };

  const fileInputRef = useRef<HTMLInputElement>(null);
  const previousDataUrlRef = useRef<string | null>(null);
  const previousPreviewUrlRef = useRef<string | null>(null);

  const revokePreviousUrls = (nextData?: string, nextPreview?: string) => {
    if (previousDataUrlRef.current && previousDataUrlRef.current !== nextData) {
      URL.revokeObjectURL(previousDataUrlRef.current);
    }
    if (
      previousPreviewUrlRef.current &&
      previousPreviewUrlRef.current !== previousDataUrlRef.current &&
      previousPreviewUrlRef.current !== nextPreview &&
      previousPreviewUrlRef.current !== nextData
    ) {
      URL.revokeObjectURL(previousPreviewUrlRef.current);
    }
    previousDataUrlRef.current = nextData || null;
    previousPreviewUrlRef.current = nextPreview || null;
  };

  // Sync dimension & KB inputs when preset or mode changes
  useEffect(() => {
    if (mode === 'photo') {
      const config = currentPreset.photo;
      setWidthInput(String(config.widthPx));
      setHeightInput(String(config.heightPx));
      setMinKbInput(String(config.minKb));
      setMaxKbInput(String(config.maxKb));
      if (initialAddDop !== undefined && selectedPresetId === initialPresetId && mode === initialMode) {
        setAddDop(initialAddDop);
      } else {
        setAddDop(Boolean(currentPreset.photo.requiresDop));
      }
    } else if (mode === 'signature') {
      const config = currentPreset.signature;
      setWidthInput(String(config.widthPx));
      setHeightInput(String(config.heightPx));
      setMinKbInput(String(config.minKb));
      setMaxKbInput(String(config.maxKb));
      setAddDop(false);
    } else if (mode === 'document') {
      const docPreset = DOC_PRESETS.find((d) => d.id === selectedDocPresetId) || DOC_PRESETS[0];
      setWidthInput(String(docPreset.w));
      setHeightInput(String(docPreset.h));
      setMinKbInput(String(docPreset.min));
      setMaxKbInput(String(docPreset.max));
      setAddDop(false);
    } else if (mode === 'thumb') {
      const thumbPreset = THUMB_PRESETS.find((tp) => tp.id === selectedThumbPresetId) || THUMB_PRESETS[0];
      setWidthInput(String(thumbPreset.w));
      setHeightInput(String(thumbPreset.h));
      setMinKbInput(String(thumbPreset.min));
      setMaxKbInput(String(thumbPreset.max));
      setAddDop(false);
    }
  }, [selectedPresetId, selectedDocPresetId, selectedThumbPresetId, mode]);

  useEffect(() => {
    return () => {
      revokePreviousUrls();
    };
  }, []);

  const processIncomingFile = async (rawFile: File) => {
    setErrorMsg('');
    setNoticeMsg('');
    try {
      if (rawFile.type === 'application/pdf' || rawFile.name.toLowerCase().endsWith('.pdf')) {
        setIsProcessing(true);
        setLoadingMsg(t.readingPdf);
        const { file: convertedFile, numPages } = await convertPdfPageToImageFile(rawFile);
        setLoadingMsg('');
        if (numPages > 1) {
          setNoticeMsg(
            lang === 'hi'
              ? `इस PDF में ${numPages} पेज हैं। सरकारी पोर्टल नियमों के लिए पेज 1 लोड किया गया है।`
              : `Multi-page PDF detected (${numPages} pages). Page 1 was loaded for single-page portal resizing.`
          );
        }
        setFile(convertedFile);
        setOriginalFile(convertedFile);
        setIsCropped(false);
        setRotation(0);
        setZoom(1.0);
        setIsProcessing(false);
        return;
      }

      setFile(rawFile);
      setOriginalFile(rawFile);
      setIsCropped(false);
      setRotation(0);
      setZoom(1.0);
    } catch (err: any) {
      setIsProcessing(false);
      setLoadingMsg('');
      setErrorMsg(
        err?.message ||
          (lang === 'hi'
            ? 'फ़ाइल लोड करने में समस्या हुई। कृपया एक वैध इमेज या PDF अपलोड करें।'
            : 'Failed to process file. Please upload a standard JPG, PNG, or PDF file.')
      );
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  // Keep ref to latest processIncomingFile for global Ctrl+V paste handler
  const processIncomingFileRef = useRef(processIncomingFile);
  processIncomingFileRef.current = processIncomingFile;

  useEffect(() => {
    const handlePaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      for (let i = 0; i < items.length; i++) {
        if (items[i].type.startsWith('image/')) {
          const pastedFile = items[i].getAsFile();
          if (pastedFile) {
            processIncomingFileRef.current(pastedFile);
            break;
          }
        }
      }
    };
    window.addEventListener('paste', handlePaste);
    return () => window.removeEventListener('paste', handlePaste);
  }, []);

  // Re-process image whenever parameters change
  useEffect(() => {
    if (!file) return;

    let isMounted = true;
    setIsProcessing(true);
    setErrorMsg('');

    const timer = setTimeout(async () => {
      try {
        const shouldClean =
          mode === 'signature' || mode === 'thumb'
            ? cleanSignature
            : mode === 'document'
            ? cleanDocument
            : false;

        const res = await processImage({
          file,
          targetWidth,
          targetHeight,
          minKb,
          maxKb,
          mode,
          addDop: mode === 'photo' && addDop,
          candidateName,
          photoDate,
          cleanSignatureBackground: shouldClean,
          rotation,
          zoom
        });

        if (isMounted) {
          revokePreviousUrls(res.dataUrl, res.previewUrl);
          setResult(res);
          setIsProcessing(false);
        } else {
          URL.revokeObjectURL(res.dataUrl);
          if (res.previewUrl !== res.dataUrl) URL.revokeObjectURL(res.previewUrl);
        }
      } catch (err: any) {
        if (isMounted) {
          setErrorMsg(err.message || 'Error processing image.');
          setIsProcessing(false);
        }
      }
    }, 120);

    return () => {
      isMounted = false;
      clearTimeout(timer);
    };
  }, [
    file,
    targetWidth,
    targetHeight,
    minKb,
    maxKb,
    mode,
    addDop,
    candidateName,
    photoDate,
    cleanSignature,
    cleanDocument,
    rotation,
    zoom
  ]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = e.target.files?.[0];
    if (selected) processIncomingFile(selected);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    const dropped = e.dataTransfer.files?.[0];
    if (dropped) processIncomingFile(dropped);
  };

  const handleApplyCrop = (croppedFile: File) => {
    setFile(croppedFile);
    setIsCropped(true);
    setRotation(0);
    setZoom(1.0);
  };

  const handleResetOriginal = () => {
    if (originalFile) {
      setFile(originalFile);
      setIsCropped(false);
      setRotation(0);
      setZoom(1.0);
    }
  };

  const handleRotate = () => {
    setRotation((prev) => (prev + 90) % 360);
  };

  const handleDownload = async () => {
    if (!result) return;
    const a = document.createElement('a');
    a.href = result.dataUrl;

    const isPdf = result.format === 'application/pdf';
    const ext = isPdf ? 'pdf' : 'jpg';
    const activeId =
      mode === 'document'
        ? selectedDocPresetId
        : mode === 'thumb'
        ? selectedThumbPresetId
        : selectedPresetId;
    const cleanExam = activeId.toUpperCase();

    let prefix = 'Sarkari_Photo';
    if (mode === 'signature') prefix = 'Sarkari_Signature';
    else if (mode === 'document') prefix = 'Sarkari_Certificate';
    else if (mode === 'thumb') prefix = 'Sarkari_Thumb_LTI';

    a.download = `${prefix}_${cleanExam}_${result.sizeKb}KB.${ext}`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);

    try {
      (window as any).gtag?.('event', 'file_download', {
        mode,
        preset: cleanExam,
        size_kb: result.sizeKb,
        format: ext
      });
      const { default: confetti } = await import('canvas-confetti');
      confetti({
        particleCount: 75,
        spread: 70,
        origin: { y: 0.6 }
      });
    } catch {
      // Ignore analytics / confetti errors
    }
  };

  // Convert preview JPEG to PNG for reliable cross-browser ClipboardItem support
  const handleCopy = async () => {
    if (!result || result.format === 'application/pdf') return;
    try {
      if (!navigator.clipboard?.write || typeof ClipboardItem === 'undefined') {
        throw new Error('Clipboard API unavailable');
      }
      const img = new Image();
      img.src = result.previewUrl;
      await new Promise<void>((resolve, reject) => {
        img.onload = () => resolve();
        img.onerror = () => reject(new Error('Image load error'));
      });

      const tmpCanvas = document.createElement('canvas');
      tmpCanvas.width = img.naturalWidth || result.width;
      tmpCanvas.height = img.naturalHeight || result.height;
      const tmpCtx = tmpCanvas.getContext('2d');
      if (!tmpCtx) throw new Error('Canvas unavailable');
      tmpCtx.drawImage(img, 0, 0);

      const pngBlob = await new Promise<Blob>((resolve, reject) => {
        tmpCanvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Blob failed'))), 'image/png');
      });

      await navigator.clipboard.write([new ClipboardItem({ 'image/png': pngBlob })]);
      setCopyStatus('copied');
      setTimeout(() => setCopyStatus('idle'), 2500);
    } catch {
      setCopyStatus('unsupported');
      setTimeout(() => setCopyStatus('idle'), 3000);
    }
  };

  const handleShareWhatsApp = () => {
    const text = encodeURIComponent(
      '🔥 Free Sarkari Photo (20KB-50KB), Signature (10KB-20KB) & Doc-to-PDF Resizer for SSC, Railway, UPSC & Banking: https://sarkariphotoresizer.com/'
    );
    window.open(`https://api.whatsapp.com/send?text=${text}`, '_blank', 'noopener,noreferrer');
  };

  const handleReset = () => {
    revokePreviousUrls();
    setFile(null);
    setOriginalFile(null);
    setIsCropped(false);
    setResult(null);
    setNoticeMsg('');
    setErrorMsg('');
    setLoadingMsg('');
    setRotation(0);
    setZoom(1.0);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const originalSizeKb = file ? Math.round((file.size / 1024) * 10) / 10 : 0;
  const reductionPercent =
    file && result && originalSizeKb > 0 && originalSizeKb > result.sizeKb
      ? Math.round(((originalSizeKb - result.sizeKb) / originalSizeKb) * 100)
      : 0;

  // Compute mobile quick bar summary accurately for every active mode
  const activeMobileSummary = (() => {
    if (mode === 'document') {
      const p = DOC_PRESETS.find((d) => d.id === selectedDocPresetId) || DOC_PRESETS[0];
      return { name: p.name, sub: `${minKb} - ${maxKb} KB PDF` };
    }
    if (mode === 'thumb') {
      const p = THUMB_PRESETS.find((tp) => tp.id === selectedThumbPresetId) || THUMB_PRESETS[0];
      return { name: p.name, sub: `${minKb} - ${maxKb} KB JPG` };
    }
    return {
      name: currentPreset.name.split('(')[0],
      sub: `${minKb} - ${maxKb} KB JPG`
    };
  })();

  const cropTargetHeight =
    mode === 'photo' && addDop ? Math.max(50, Math.round(targetHeight * 0.82)) : targetHeight;

  return (
    <div className="w-full max-w-5xl mx-auto space-y-6">
      {/* 1. Mode Switcher Bar + Language Toggle */}
      <div className="bg-slate-900/95 backdrop-blur-md p-2.5 sm:p-3 rounded-2xl shadow-xl border border-slate-800 space-y-2">
        <div className="flex items-center justify-between px-1 text-xs">
          <div className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
            <span className="text-[11px] font-black text-slate-300 uppercase tracking-wider">
              {t.selectTool}
            </span>
          </div>

          <div className="flex items-center gap-0.5 bg-slate-800/90 p-0.5 rounded-xl border border-slate-700/80">
            <Globe className="w-3.5 h-3.5 text-slate-400 ml-1.5 mr-0.5" aria-hidden="true" />
            <button
              type="button"
              onClick={() => setLang('en')}
              className={`px-2 py-0.5 rounded-lg text-[10px] font-black transition-colors cursor-pointer ${
                lang === 'en' ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              EN
            </button>
            <button
              type="button"
              onClick={() => setLang('hi')}
              className={`px-2 py-0.5 rounded-lg text-[10px] font-black transition-colors cursor-pointer ${
                lang === 'hi' ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              हिन्दी
            </button>
          </div>
        </div>

        {/* 4 Mode Buttons */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 sm:gap-2">
          <button
            type="button"
            onClick={() => setMode('photo')}
            aria-label="Switch to Passport Photo Resizer mode"
            className={`flex items-center justify-center gap-1.5 py-2 px-2 rounded-xl font-bold text-xs sm:text-sm whitespace-nowrap transition-all duration-200 cursor-pointer ${
              mode === 'photo'
                ? 'bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-md shadow-blue-500/25 ring-2 ring-blue-400/40'
                : 'bg-slate-800/80 hover:bg-slate-700/80 text-slate-200 hover:text-white border border-slate-700/70'
            }`}
          >
            <ImageIcon className={`w-4 h-4 shrink-0 ${mode === 'photo' ? 'text-white' : 'text-blue-400'}`} />
            <span>{t.photoTab}</span>
            <span className="text-[10px] font-medium opacity-85">(20-50K)</span>
          </button>

          <button
            type="button"
            onClick={() => setMode('signature')}
            aria-label="Switch to Signature Resizer mode"
            className={`flex items-center justify-center gap-1.5 py-2 px-2 rounded-xl font-bold text-xs sm:text-sm whitespace-nowrap transition-all duration-200 cursor-pointer ${
              mode === 'signature'
                ? 'bg-gradient-to-r from-teal-600 to-emerald-600 text-white shadow-md shadow-emerald-500/25 ring-2 ring-emerald-400/40'
                : 'bg-slate-800/80 hover:bg-slate-700/80 text-slate-200 hover:text-white border border-slate-700/70'
            }`}
          >
            <PenTool className={`w-4 h-4 shrink-0 ${mode === 'signature' ? 'text-white' : 'text-teal-400'}`} />
            <span>{t.sigTab}</span>
            <span className="text-[10px] font-medium opacity-85">(10-20K)</span>
          </button>

          <button
            type="button"
            onClick={() => setMode('document')}
            aria-label="Switch to Doc to PDF Resizer mode"
            className={`flex items-center justify-center gap-1.5 py-2 px-2 rounded-xl font-bold text-xs sm:text-sm whitespace-nowrap transition-all duration-200 cursor-pointer ${
              mode === 'document'
                ? 'bg-gradient-to-r from-emerald-600 to-teal-600 text-white shadow-md shadow-emerald-500/25 ring-2 ring-emerald-400/40'
                : 'bg-slate-800/80 hover:bg-slate-700/80 text-slate-200 hover:text-white border border-slate-700/70'
            }`}
          >
            <FileText className={`w-4 h-4 shrink-0 ${mode === 'document' ? 'text-white' : 'text-emerald-400'}`} />
            <span>{t.docTab}</span>
            <span className="text-[10px] font-medium opacity-85">(100-300K)</span>
          </button>

          <button
            type="button"
            onClick={() => setMode('thumb')}
            aria-label="Switch to Left Thumb Impression LTI mode"
            className={`flex items-center justify-center gap-1.5 py-2 px-2 rounded-xl font-bold text-xs sm:text-sm whitespace-nowrap transition-all duration-200 cursor-pointer ${
              mode === 'thumb'
                ? 'bg-gradient-to-r from-purple-600 to-indigo-600 text-white shadow-md shadow-purple-500/25 ring-2 ring-purple-400/40'
                : 'bg-slate-800/80 hover:bg-slate-700/80 text-slate-200 hover:text-white border border-slate-700/70'
            }`}
          >
            <Fingerprint className={`w-4 h-4 shrink-0 ${mode === 'thumb' ? 'text-white' : 'text-purple-400'}`} />
            <span>{t.thumbTab}</span>
            <span className="text-[10px] font-medium opacity-85">(10-50K)</span>
          </button>
        </div>
      </div>

      {/* 2. Main Processing Deck */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column: Preset & Parameter Controls */}
        <div className="lg:col-span-5 space-y-5 order-2 lg:order-1">
          {/* Preset Selector Card (Mode-aware) */}
          <div className="bg-white rounded-2xl p-5 shadow-sm border border-slate-200/80 space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-sm font-black text-slate-800 uppercase tracking-wider flex items-center gap-2">
                <Settings className="w-4 h-4 text-blue-600" />
                <span>{t.targetSpec}</span>
              </span>
              <span className="text-xs font-semibold text-blue-700 bg-blue-50 border border-blue-200 px-2 py-0.5 rounded-md">
                {t.officialSpec}
              </span>
            </div>

            <div className="space-y-2 max-h-[360px] overflow-y-auto pr-1">
              {mode === 'document'
                ? DOC_PRESETS.map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => setSelectedDocPresetId(preset.id)}
                      className={`w-full text-left p-3 rounded-xl border transition-all flex items-center justify-between cursor-pointer ${
                        selectedDocPresetId === preset.id
                          ? 'border-blue-600 bg-blue-50/70 ring-2 ring-blue-500/20'
                          : 'border-slate-200 hover:border-slate-300 hover:bg-slate-50/50'
                      }`}
                    >
                      <div className="pr-2">
                        <div className="font-bold text-slate-900 text-xs sm:text-sm">{preset.name}</div>
                        <div className="text-[11px] text-slate-600 mt-0.5">
                          {preset.w}x{preset.h} px • {preset.min}-{preset.max} KB PDF
                        </div>
                      </div>
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-full whitespace-nowrap shrink-0 ${
                          selectedDocPresetId === preset.id
                            ? 'bg-blue-600 text-white'
                            : 'bg-slate-100 text-slate-700 border border-slate-200'
                        }`}
                      >
                        {preset.badge}
                      </span>
                    </button>
                  ))
                : mode === 'thumb'
                ? THUMB_PRESETS.map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => setSelectedThumbPresetId(preset.id)}
                      className={`w-full text-left p-3 rounded-xl border transition-all flex items-center justify-between cursor-pointer ${
                        selectedThumbPresetId === preset.id
                          ? 'border-blue-600 bg-blue-50/70 ring-2 ring-blue-500/20'
                          : 'border-slate-200 hover:border-slate-300 hover:bg-slate-50/50'
                      }`}
                    >
                      <div className="pr-2">
                        <div className="font-bold text-slate-900 text-xs sm:text-sm">{preset.name}</div>
                        <div className="text-[11px] text-slate-600 mt-0.5">
                          {preset.w}x{preset.h} px • {preset.min}-{preset.max} KB JPG
                        </div>
                      </div>
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-full whitespace-nowrap shrink-0 ${
                          selectedThumbPresetId === preset.id
                            ? 'bg-blue-600 text-white'
                            : 'bg-slate-100 text-slate-700 border border-slate-200'
                        }`}
                      >
                        {preset.badge}
                      </span>
                    </button>
                  ))
                : EXAM_PRESETS.map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => setSelectedPresetId(preset.id)}
                      aria-label={`Select ${preset.name} specifications`}
                      className={`w-full text-left p-3 rounded-xl border transition-all flex items-center justify-between cursor-pointer ${
                        selectedPresetId === preset.id
                          ? 'border-blue-600 bg-blue-50/70 ring-2 ring-blue-500/20'
                          : 'border-slate-200 hover:border-slate-300 hover:bg-slate-50/50'
                      }`}
                    >
                      <div className="pr-2">
                        <div className="font-bold text-slate-900 text-xs sm:text-sm">{preset.name}</div>
                        <div className="text-[11px] text-slate-600 mt-0.5">
                          {mode === 'photo'
                            ? `${preset.photo.widthPx}x${preset.photo.heightPx} px • ${preset.photo.minKb}-${preset.photo.maxKb} KB`
                            : `${preset.signature.widthPx}x${preset.signature.heightPx} px • ${preset.signature.minKb}-${preset.signature.maxKb} KB`}
                        </div>
                      </div>
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-full whitespace-nowrap shrink-0 ${
                          selectedPresetId === preset.id
                            ? 'bg-blue-600 text-white'
                            : 'bg-slate-100 text-slate-700 border border-slate-200'
                        }`}
                      >
                        {preset.badge}
                      </span>
                    </button>
                  ))}
            </div>
          </div>

          {/* Size & Dimension Fine-Tuning */}
          <div className="bg-white rounded-2xl p-5 shadow-sm border border-slate-200/80 space-y-4">
            <h2 className="text-sm font-black text-slate-800 uppercase tracking-wider">
              {t.specHeader}
            </h2>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="target-width" className="block text-xs font-bold text-slate-700 mb-1">
                  {t.widthPx}
                </label>
                <input
                  id="target-width"
                  type="number"
                  min={50}
                  max={3000}
                  aria-label={t.widthPx}
                  value={widthInput}
                  onChange={(e) => setWidthInput(e.target.value)}
                  onBlur={() => setWidthInput(String(targetWidth))}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm font-semibold focus:ring-2 focus:ring-blue-500 outline-none"
                />
              </div>
              <div>
                <label htmlFor="target-height" className="block text-xs font-bold text-slate-700 mb-1">
                  {t.heightPx}
                </label>
                <input
                  id="target-height"
                  type="number"
                  min={50}
                  max={3000}
                  aria-label={t.heightPx}
                  value={heightInput}
                  onChange={(e) => setHeightInput(e.target.value)}
                  onBlur={() => setHeightInput(String(targetHeight))}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm font-semibold focus:ring-2 focus:ring-blue-500 outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-1">
              <div>
                <label htmlFor="min-kb" className="block text-xs font-bold text-slate-700 mb-1">
                  {t.minKb}
                </label>
                <input
                  id="min-kb"
                  type="number"
                  min={1}
                  max={5000}
                  aria-label={t.minKb}
                  value={minKbInput}
                  onChange={(e) => setMinKbInput(e.target.value)}
                  onBlur={() => setMinKbInput(String(minKb))}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm font-semibold focus:ring-2 focus:ring-blue-500 outline-none"
                />
              </div>
              <div>
                <label htmlFor="max-kb" className="block text-xs font-bold text-slate-700 mb-1">
                  {t.maxKb}
                </label>
                <input
                  id="max-kb"
                  type="number"
                  min={1}
                  max={5000}
                  aria-label={t.maxKb}
                  value={maxKbInput}
                  onChange={(e) => setMaxKbInput(e.target.value)}
                  onBlur={() => setMaxKbInput(String(maxKb))}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm font-semibold focus:ring-2 focus:ring-blue-500 outline-none"
                />
              </div>
            </div>

            {/* Photo Mode Feature: Name & Date of Photo (DOP) */}
            {mode === 'photo' && (
              <div className="pt-2 border-t border-slate-100 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <input
                      id="add-dop-checkbox"
                      type="checkbox"
                      checked={addDop}
                      onChange={(e) => setAddDop(e.target.checked)}
                      className="w-4 h-4 text-blue-600 rounded border-slate-300 focus:ring-blue-500 cursor-pointer"
                    />
                    <label htmlFor="add-dop-checkbox" className="text-xs font-bold text-slate-800 cursor-pointer">
                      {t.addDop}
                    </label>
                  </div>
                  <span className="text-[10px] font-bold bg-amber-100 text-amber-900 border border-amber-300 px-1.5 py-0.5 rounded shrink-0">
                    UPSC / SSC
                  </span>
                </div>

                {addDop && (
                  <div className="space-y-2 p-3 bg-slate-50 rounded-xl border border-slate-200">
                    <div>
                      <label htmlFor="candidate-name" className="text-[11px] font-bold text-slate-700 mb-1 flex items-center gap-1">
                        <User className="w-3 h-3 text-slate-500" />
                        <span>{t.candidateName}</span>
                      </label>
                      <input
                        id="candidate-name"
                        type="text"
                        placeholder="e.g. RAHUL SHARMA"
                        value={candidateName}
                        onChange={(e) => setCandidateName(e.target.value)}
                        className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg text-xs font-semibold uppercase focus:ring-2 focus:ring-blue-500 outline-none"
                      />
                    </div>
                    <div>
                      <label htmlFor="photo-date" className="text-[11px] font-bold text-slate-700 mb-1 flex items-center gap-1">
                        <Calendar className="w-3 h-3 text-slate-500" />
                        <span>{t.photoDate}</span>
                      </label>
                      <input
                        id="photo-date"
                        type="text"
                        placeholder="e.g. 28-11-2026"
                        value={photoDate}
                        onChange={(e) => setPhotoDate(e.target.value)}
                        className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg text-xs font-semibold focus:ring-2 focus:ring-blue-500 outline-none"
                      />
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Signature & Thumb Mode Feature: Contrast Cleaner */}
            {(mode === 'signature' || mode === 'thumb') && (
              <div className="pt-2 border-t border-slate-100 flex items-start gap-2.5">
                <input
                  id="clean-sig-checkbox"
                  type="checkbox"
                  checked={cleanSignature}
                  onChange={(e) => setCleanSignature(e.target.checked)}
                  className="w-4 h-4 mt-0.5 text-emerald-600 rounded border-slate-300 focus:ring-emerald-500 cursor-pointer shrink-0"
                />
                <label htmlFor="clean-sig-checkbox" className="cursor-pointer space-y-0.5">
                  <span className="text-xs font-bold text-slate-800 block">{t.cleanBg}</span>
                  <span className="text-[11px] text-slate-600 block">{t.cleanBgDesc}</span>
                </label>
              </div>
            )}

            {/* Document PDF Mode Note + Opt-In B&W Shadow Cleaner */}
            {mode === 'document' && (
              <div className="pt-2 border-t border-slate-100 space-y-3">
                <div className="flex items-start gap-2.5">
                  <input
                    id="clean-doc-checkbox"
                    type="checkbox"
                    checked={cleanDocument}
                    onChange={(e) => setCleanDocument(e.target.checked)}
                    className="w-4 h-4 mt-0.5 text-emerald-600 rounded border-slate-300 focus:ring-emerald-500 cursor-pointer shrink-0"
                  />
                  <label htmlFor="clean-doc-checkbox" className="cursor-pointer space-y-0.5">
                    <span className="text-xs font-bold text-slate-800 block">{t.cleanDocBg}</span>
                    <span className="text-[11px] text-slate-600 block">{t.cleanDocBgDesc}</span>
                  </label>
                </div>

                <div className="p-3 bg-emerald-50/70 rounded-xl border border-emerald-200 text-xs text-emerald-950 space-y-1">
                  <span className="font-bold flex items-center gap-1.5 text-emerald-800">
                    <FileText className="w-3.5 h-3.5" />
                    <span>{t.docStandardTitle}</span>
                  </span>
                  <p className="text-[11px] text-emerald-800 leading-relaxed">{t.docInfo}</p>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Right Column: Upload, Processing & Download Deck */}
        <div className="lg:col-span-7 space-y-4 sm:space-y-5 order-1 lg:order-2">
          {/* Mobile-Only Quick Preset Selector Bar */}
          <div className="lg:hidden flex items-center justify-between p-3 bg-white rounded-2xl border border-slate-200/80 shadow-2xs gap-2">
            <div className="min-w-0">
              <span className="text-[10px] uppercase font-bold text-slate-500 block">{t.targetExam}</span>
              <span className="text-xs font-black text-slate-900 block truncate">
                {activeMobileSummary.name}
              </span>
              <span className="text-[10px] text-blue-600 font-bold block">
                {activeMobileSummary.sub}
              </span>
            </div>

            {mode === 'document' ? (
              <select
                value={selectedDocPresetId}
                onChange={(e) => setSelectedDocPresetId(e.target.value)}
                aria-label="Change document PDF preset"
                className="text-xs font-bold bg-blue-50 text-blue-700 border border-blue-200 rounded-xl px-2.5 py-2 outline-none cursor-pointer shrink-0 max-w-[165px]"
              >
                {DOC_PRESETS.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.badge} - {p.name}
                  </option>
                ))}
              </select>
            ) : mode === 'thumb' ? (
              <select
                value={selectedThumbPresetId}
                onChange={(e) => setSelectedThumbPresetId(e.target.value)}
                aria-label="Change thumb impression preset"
                className="text-xs font-bold bg-blue-50 text-blue-700 border border-blue-200 rounded-xl px-2.5 py-2 outline-none cursor-pointer shrink-0 max-w-[165px]"
              >
                {THUMB_PRESETS.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.badge} - {p.name}
                  </option>
                ))}
              </select>
            ) : (
              <select
                value={selectedPresetId}
                onChange={(e) => setSelectedPresetId(e.target.value)}
                aria-label="Change target examination preset"
                className="text-xs font-bold bg-blue-50 text-blue-700 border border-blue-200 rounded-xl px-2.5 py-2 outline-none cursor-pointer shrink-0 max-w-[165px]"
              >
                {EXAM_PRESETS.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.badge} - {p.name.split('(')[0]}
                  </option>
                ))}
              </select>
            )}
          </div>

          {/* Loading banner while parsing uploaded PDF */}
          {!file && loadingMsg && (
            <div className="p-4 bg-blue-50 border border-blue-200 rounded-2xl text-blue-900 text-xs sm:text-sm font-semibold flex items-center gap-2.5 shadow-sm">
              <Sparkles className="w-5 h-5 shrink-0 text-blue-600 animate-spin" />
              <span>{loadingMsg}</span>
            </div>
          )}

          {/* Error banner when no file selected */}
          {!file && errorMsg && (
            <div className="p-4 bg-amber-50 border border-amber-300 rounded-2xl text-amber-900 text-xs sm:text-sm font-semibold flex items-start gap-2.5 shadow-sm">
              <AlertTriangle className="w-5 h-5 shrink-0 text-amber-600 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Multi-page PDF friendly notice */}
          {file && noticeMsg && (
            <div className="p-3.5 bg-blue-50 border border-blue-200 rounded-2xl text-blue-900 text-xs font-semibold flex items-start gap-2 shadow-2xs">
              <Info className="w-4 h-4 shrink-0 text-blue-600 mt-0.5" />
              <span>{noticeMsg}</span>
            </div>
          )}

          {/* Upload Dropzone or Output View */}
          {!file ? (
            <div
              onDragOver={(e) => e.preventDefault()}
              onDrop={handleDrop}
              onClick={() => fileInputRef.current?.click()}
              className="bg-white rounded-3xl p-5 sm:p-12 border-2 border-dashed border-slate-300 hover:border-blue-500 hover:bg-blue-50/20 cursor-pointer transition-all flex flex-col items-center justify-center text-center shadow-xs min-h-[250px] sm:min-h-[380px]"
            >
              <input
                id="file-upload-input"
                ref={fileInputRef}
                type="file"
                aria-label="Upload photo, signature, or document file from device"
                accept={
                  mode === 'document'
                    ? '.pdf,.jpg,.jpeg,.png,.webp,application/pdf,image/*'
                    : '.jpg,.jpeg,.png,.webp,image/*'
                }
                onChange={handleFileChange}
                className="hidden"
              />
              <div className="w-12 h-12 sm:w-16 sm:h-16 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center mb-2.5 sm:mb-4 shadow-inner">
                {mode === 'document' ? (
                  <FileText className="w-6 h-6 sm:w-8 sm:h-8" />
                ) : mode === 'thumb' ? (
                  <Fingerprint className="w-6 h-6 sm:w-8 sm:h-8" />
                ) : (
                  <Upload className="w-6 h-6 sm:w-8 sm:h-8" />
                )}
              </div>
              <h2 className="text-base sm:text-xl font-black text-slate-900 mb-1">
                {mode === 'document'
                  ? t.uploadDocHeading
                  : mode === 'thumb'
                  ? t.uploadThumbHeading
                  : t.uploadHeading(mode === 'photo' ? t.photoTab : t.sigTab)}
              </h2>
              <p className="text-xs sm:text-sm text-slate-600 max-w-sm mb-3 sm:mb-4 leading-relaxed">
                {mode === 'document'
                  ? t.uploadDocSub
                  : mode === 'thumb'
                  ? t.uploadThumbSub
                  : t.uploadSub}
              </p>
              <button
                type="button"
                aria-label={t.chooseBtn}
                className="bg-blue-600 hover:bg-blue-700 text-white font-black text-xs sm:text-sm px-6 py-2.5 rounded-xl shadow-md transition-all cursor-pointer"
              >
                {t.chooseBtn}
              </button>
            </div>
          ) : (
            <div className="bg-white rounded-3xl p-5 sm:p-6 shadow-sm border border-slate-200/80 space-y-5">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse"></span>
                  <span className="text-xs font-black text-slate-700 uppercase tracking-wider">
                    {t.livePreview}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={handleReset}
                  aria-label={t.uploadDiffPhoto}
                  className="text-xs font-bold text-slate-600 hover:text-red-600 flex items-center gap-1 transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>{t.uploadDiffPhoto}</span>
                </button>
              </div>

              {/* Adjustments Toolbar */}
              <div className="flex flex-wrap items-center justify-between gap-3 p-3 bg-slate-50 rounded-xl border border-slate-200/70 text-xs">
                <div className="flex items-center gap-2 flex-wrap">
                  <button
                    type="button"
                    onClick={() => setIsCropModalOpen(true)}
                    aria-label={t.cropTool}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-lg shadow-2xs hover:shadow-xs transition-all cursor-pointer"
                  >
                    <Crop className="w-3.5 h-3.5" />
                    <span>{t.cropTool}</span>
                  </button>

                  {isCropped && (
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-emerald-800 bg-emerald-100/80 border border-emerald-300 px-2 py-1 rounded-lg">
                      <span>{t.cropped}</span>
                      <button
                        type="button"
                        onClick={handleResetOriginal}
                        title="Revert back to uncropped original image"
                        className="text-blue-700 hover:text-blue-900 underline font-black ml-0.5 cursor-pointer"
                      >
                        {t.reset}
                      </button>
                    </span>
                  )}

                  <button
                    type="button"
                    onClick={handleRotate}
                    aria-label="Rotate image 90 degrees clockwise"
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-white border border-slate-300 hover:border-slate-400 text-slate-800 font-bold rounded-lg shadow-2xs hover:bg-slate-50 transition-colors cursor-pointer"
                  >
                    <RotateCw className="w-3.5 h-3.5 text-blue-600" />
                    <span>{t.rotate}</span>
                  </button>
                  {rotation !== 0 && (
                    <span className="text-[11px] font-semibold text-blue-700 bg-blue-50 border border-blue-200 px-2 py-0.5 rounded">
                      {rotation}°
                    </span>
                  )}

                  {mode === 'photo' && (
                    <button
                      type="button"
                      onClick={() => setShowFaceGuidePreview(!showFaceGuidePreview)}
                      aria-label="Toggle official 70-80% face guide overlay"
                      className={`inline-flex items-center gap-1 px-2.5 py-1.5 font-bold rounded-lg border shadow-2xs transition-colors cursor-pointer ${
                        showFaceGuidePreview
                          ? 'bg-amber-100 text-amber-950 border-amber-300'
                          : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                      }`}
                    >
                      <User className="w-3.5 h-3.5 text-amber-600" />
                      <span>{t.faceGuide}</span>
                    </button>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <ZoomIn className="w-4 h-4 text-slate-600" />
                  <label htmlFor="zoom-slider-input" className="text-slate-700 font-bold">
                    {t.zoom}
                  </label>
                  <input
                    id="zoom-slider-input"
                    type="range"
                    aria-label="Adjust zoom level"
                    min="0.6"
                    max="2.5"
                    step="0.05"
                    value={zoom}
                    onChange={(e) => setZoom(parseFloat(e.target.value))}
                    className="w-20 sm:w-28 accent-blue-600 cursor-pointer"
                  />
                  <span className="text-[11px] font-mono font-bold text-slate-700 w-9">
                    {Math.round(zoom * 100)}%
                  </span>
                </div>
              </div>

              {errorMsg && (
                <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-red-700 text-xs font-semibold flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0 text-red-600" />
                  <span>{errorMsg}</span>
                </div>
              )}

              {/* Image / PDF Page Preview Canvas */}
              <div className="flex flex-col items-center justify-center bg-slate-50/70 rounded-2xl p-4 sm:p-6 border border-slate-200/60 min-h-[260px]">
                {isProcessing ? (
                  <div className="flex flex-col items-center gap-3 text-slate-600 py-12">
                    <Sparkles className="w-8 h-8 animate-spin text-blue-600" />
                    <span className="text-xs font-bold">{t.compressing}</span>
                  </div>
                ) : result ? (
                  <div className="flex flex-col items-center gap-3.5 w-full">
                    {result.format === 'application/pdf' && (
                      <span className="inline-flex items-center gap-1.5 text-[11px] font-bold bg-blue-50 text-blue-800 border border-blue-200 px-3 py-1 rounded-full">
                        <FileText className="w-3.5 h-3.5" />
                        <span>{t.pdfPreviewBadge}</span>
                      </span>
                    )}

                    <div className="relative p-2 bg-white rounded-xl shadow-md border border-slate-200">
                      <img
                        src={result.previewUrl}
                        alt="Resized Sarkari Document Preview"
                        className="max-h-[280px] w-auto object-contain rounded-lg shadow-2xs block"
                      />

                      {mode === 'photo' && showFaceGuidePreview && (
                        <div className="absolute inset-2 pointer-events-none flex items-center justify-center">
                          <div className="w-[72%] h-[78%] rounded-full border-2 border-dashed border-amber-500 bg-amber-400/10 flex flex-col items-center justify-between py-2 shadow-inner">
                            <span className="text-[9px] font-black text-amber-950 bg-amber-200/90 px-1 rounded uppercase">
                              Head Top
                            </span>
                            <span className="text-[9px] font-black text-amber-950 bg-amber-200/90 px-1 rounded uppercase">
                              70-80% Face Zone
                            </span>
                            <span className="text-[9px] font-black text-amber-950 bg-amber-200/90 px-1 rounded uppercase">
                              Chin Line
                            </span>
                          </div>
                        </div>
                      )}
                    </div>

                    {originalSizeKb > 0 && (
                      <div className="flex items-center gap-2 text-[11px] text-slate-700 font-medium bg-white px-3 py-1 rounded-full border border-slate-200 shadow-2xs">
                        <span>
                          {t.original} <strong>{originalSizeKb} KB</strong>
                        </span>
                        <ArrowRight className="w-3 h-3 text-slate-500" />
                        <span className="text-blue-700 font-bold">
                          {t.newLabel} {result.sizeKb} KB
                        </span>
                        {reductionPercent > 0 && (
                          <span className="bg-emerald-100 text-emerald-900 border border-emerald-300 text-[10px] font-black px-1.5 py-0.2 rounded-full">
                            -{reductionPercent}%
                          </span>
                        )}
                      </div>
                    )}

                    <div
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-black text-center ${
                        result.isValid
                          ? 'bg-emerald-50 text-emerald-800 border border-emerald-300'
                          : 'bg-amber-50 text-amber-900 border border-amber-300'
                      }`}
                    >
                      {result.isValid ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
                      ) : (
                        <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0" />
                      )}
                      <span>
                        {t.sizeLabel} {result.sizeKb} KB ({t.targetLabel} {minKb} - {maxKb} KB) • {result.width}x
                        {result.height} px
                      </span>
                    </div>
                  </div>
                ) : null}
              </div>

              {/* Download Action Box */}
              {result && (() => {
                const isPdf = result.format === 'application/pdf';
                const modeLabel =
                  mode === 'photo'
                    ? t.photoTab
                    : mode === 'signature'
                    ? t.sigTab
                    : mode === 'thumb'
                    ? t.thumbTab
                    : lang === 'hi'
                    ? 'दस्तावेज़'
                    : 'Certificate';

                return (
                  <div className="space-y-3 pt-2">
                    <div className="flex flex-col sm:flex-row gap-2.5">
                      <button
                        type="button"
                        onClick={handleDownload}
                        aria-label={t.downloadBtn(modeLabel, isPdf)}
                        className="flex-1 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white font-black text-sm sm:text-base py-3.5 px-6 rounded-2xl shadow-lg shadow-emerald-600/25 flex items-center justify-center gap-2 transition-all transform active:scale-[0.99] cursor-pointer"
                      >
                        <Download className="w-5 h-5" />
                        <span>{t.downloadBtn(modeLabel, isPdf)}</span>
                      </button>

                      {!isPdf && (
                        <button
                          type="button"
                          onClick={handleCopy}
                          aria-label={t.copyBtn}
                          className="bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-xs sm:text-sm py-3 px-4 rounded-2xl border border-slate-300 flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                        >
                          {copyStatus === 'copied' ? (
                            <>
                              <Check className="w-4 h-4 text-emerald-700" />
                              <span className="text-emerald-800">{t.copiedBtn}</span>
                            </>
                          ) : copyStatus === 'unsupported' ? (
                            <>
                              <AlertTriangle className="w-4 h-4 text-amber-600" />
                              <span className="text-amber-800">{t.copyUnsupportedBtn}</span>
                            </>
                          ) : (
                            <>
                              <Copy className="w-4 h-4" />
                              <span>{t.copyBtn}</span>
                            </>
                          )}
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={handleShareWhatsApp}
                        aria-label="Share tool with friends on WhatsApp"
                        className="bg-emerald-50 hover:bg-emerald-100 text-emerald-800 font-bold text-xs sm:text-sm py-3 px-3.5 rounded-2xl border border-emerald-300 flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                        title="Share with friends on WhatsApp"
                      >
                        <Share2 className="w-4 h-4" />
                        <span className="hidden sm:inline">WhatsApp</span>
                      </button>
                    </div>

                    <div className="flex items-center justify-center gap-2 text-[11px] text-slate-600 font-semibold text-center">
                      <span>{result.isValid ? `✅ ${t.compliantMsg}` : `⚠️ ${t.outsideRangeMsg}`}</span>
                    </div>

                    {/* Official Exam Portals Direct Link Bar */}
                    <div className="p-3 bg-gradient-to-br from-slate-50 to-blue-50/50 rounded-2xl border border-slate-200/90 space-y-2">
                      <span className="text-[11px] font-black text-slate-800 tracking-wide flex items-center gap-1.5">
                        <ArrowRight className="w-3.5 h-3.5 text-blue-600" />
                        {t.nextStepsHeading}
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        <a
                          href="https://ssc.gov.in"
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 px-2.5 py-1 bg-white hover:bg-blue-50 text-slate-800 hover:text-blue-700 font-bold text-xs rounded-xl border border-slate-200 shadow-sm transition-all"
                        >
                          <span>SSC Portal</span>
                          <ExternalLink className="w-3 h-3 text-slate-400" />
                        </a>
                        <a
                          href="https://upsconline.nic.in"
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 px-2.5 py-1 bg-white hover:bg-blue-50 text-slate-800 hover:text-blue-700 font-bold text-xs rounded-xl border border-slate-200 shadow-sm transition-all"
                        >
                          <span>UPSC OTR</span>
                          <ExternalLink className="w-3 h-3 text-slate-400" />
                        </a>
                        <a
                          href="https://rrbapply.gov.in"
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 px-2.5 py-1 bg-white hover:bg-blue-50 text-slate-800 hover:text-blue-700 font-bold text-xs rounded-xl border border-slate-200 shadow-sm transition-all"
                        >
                          <span>RRB Apply</span>
                          <ExternalLink className="w-3 h-3 text-slate-400" />
                        </a>
                        <a
                          href="https://ibps.in"
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 px-2.5 py-1 bg-white hover:bg-blue-50 text-slate-800 hover:text-blue-700 font-bold text-xs rounded-xl border border-slate-200 shadow-sm transition-all"
                        >
                          <span>IBPS Online</span>
                          <ExternalLink className="w-3 h-3 text-slate-400" />
                        </a>
                        <a
                          href="https://exams.nta.ac.in"
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 px-2.5 py-1 bg-white hover:bg-blue-50 text-slate-800 hover:text-blue-700 font-bold text-xs rounded-xl border border-slate-200 shadow-sm transition-all"
                        >
                          <span>NTA Exams</span>
                          <ExternalLink className="w-3 h-3 text-slate-400" />
                        </a>
                      </div>
                    </div>

                    {/* Genuine User Rating Feedback Widget */}
                    <div className="p-3 bg-slate-50/90 rounded-2xl border border-slate-200/90 text-center space-y-1">
                      <span className="text-[11px] font-bold text-slate-700 block">
                        {ratingSubmitted ? t.ratingThankYou : t.ratingPrompt}
                      </span>
                      <div className="flex items-center justify-center gap-1.5">
                        {[1, 2, 3, 4, 5].map((star) => (
                          <button
                            key={star}
                            type="button"
                            onClick={() => handleRate(star)}
                            aria-label={`Rate ${star} out of 5 stars`}
                            className="p-1 hover:scale-125 transition-transform cursor-pointer"
                          >
                            <Star
                              className={`w-4 h-4 ${
                                star <= userRating
                                  ? 'text-amber-400 fill-current'
                                  : 'text-slate-300 hover:text-amber-300'
                              }`}
                            />
                          </button>
                        ))}
                      </div>
                      {ratingSubmitted && (
                        <span className="text-[10px] text-emerald-700 font-semibold block">
                          {t.ratingSub}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })()}
            </div>
          )}

          {/* Privacy & Trust Guarantee */}
          <div className="bg-gradient-to-r from-blue-50/80 via-white to-blue-50/80 rounded-2xl p-4 border border-blue-100 flex items-start gap-3">
            <div className="p-2 bg-blue-600 text-white rounded-xl shrink-0 mt-0.5">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-xs font-black text-slate-900 uppercase tracking-wide">
                {t.secureTitle}
              </h3>
              <p className="text-[11px] text-slate-700 mt-0.5 leading-relaxed">{t.secureDesc}</p>
            </div>
          </div>
        </div>
      </div>

      {/* Interactive Aspect-Ratio Locked Crop Modal */}
      {file && (
        <CropModal
          isOpen={isCropModalOpen}
          onClose={() => setIsCropModalOpen(false)}
          file={originalFile || file}
          targetWidth={targetWidth}
          targetHeight={cropTargetHeight}
          onApplyCrop={handleApplyCrop}
          mode={mode}
        />
      )}
    </div>
  );
}
