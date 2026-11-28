/**
 * Client-Side PDF Renderer using Mozilla's PDF.js
 * Dynamically loads PDF.js only when a user uploads an existing .pdf document.
 * Renders page 1 at high resolution (up to 300 DPI) into a JPEG File.
 */

export interface PdfRenderResult {
  file: File;
  numPages: number;
}

let pdfjsPromise: Promise<any> | null = null;

function loadPdfJs(): Promise<any> {
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('PDF rendering is only supported in browser environments.'));
  }

  if ((window as any).pdfjsLib) {
    return Promise.resolve((window as any).pdfjsLib);
  }

  if (!pdfjsPromise) {
    pdfjsPromise = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js';
      script.async = true;
      script.onload = () => {
        const lib = (window as any).pdfjsLib;
        if (lib) {
          lib.GlobalWorkerOptions.workerSrc =
            'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
          resolve(lib);
        } else {
          pdfjsPromise = null;
          reject(new Error('PDF engine failed to initialize. Please try uploading a JPG or PNG image instead.'));
        }
      };
      script.onerror = () => {
        pdfjsPromise = null;
        reject(new Error('Could not load PDF reader (check internet connection), or upload a mobile photo (JPG/PNG) directly.'));
      };
      document.head.appendChild(script);
    });
  }

  return pdfjsPromise;
}

/**
 * Converts the first page of an uploaded PDF File into a high-quality JPEG File
 */
export async function convertPdfPageToImageFile(pdfFile: File): Promise<PdfRenderResult> {
  const pdfjsLib = await loadPdfJs();
  const arrayBuffer = await pdfFile.arrayBuffer();

  let pdf: any;
  try {
    const loadingTask = pdfjsLib.getDocument({ data: arrayBuffer });
    pdf = await loadingTask.promise;
  } catch (err: any) {
    if (err?.name === 'PasswordException') {
      throw new Error(
        'This PDF is password-protected (e.g. e-Aadhaar / DigiLocker). Please unlock/print-to-PDF without a password or upload a clear photo/screenshot.'
      );
    }
    throw new Error('Could not read this PDF file. Please verify the PDF is valid or upload a JPG/PNG image.');
  }

  if (!pdf || pdf.numPages < 1) {
    throw new Error('The selected PDF file has no pages.');
  }

  const page = await pdf.getPage(1);

  // Render at crisp scale targeting ~2400px longest dimension
  const baseViewport = page.getViewport({ scale: 1.0 });
  const maxDim = Math.max(baseViewport.width, baseViewport.height);
  const scale = Math.max(1.8, Math.min(3.2, 2400 / (maxDim || 800)));
  const viewport = page.getViewport({ scale });

  const canvas = document.createElement('canvas');
  canvas.width = Math.round(viewport.width);
  canvas.height = Math.round(viewport.height);
  const ctx = canvas.getContext('2d', { alpha: false });
  if (!ctx) {
    throw new Error('Failed to create canvas context for PDF rendering.');
  }

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  await page.render({
    canvasContext: ctx,
    viewport
  }).promise;

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => {
        if (b) resolve(b);
        else reject(new Error('Failed to render image from PDF page.'));
      },
      'image/jpeg',
      0.95
    );
  });

  const baseName = pdfFile.name.replace(/\.[^/.]+$/, '');
  return {
    file: new File([blob], `${baseName}_converted.jpg`, { type: 'image/jpeg' }),
    numPages: pdf.numPages
  };
}
