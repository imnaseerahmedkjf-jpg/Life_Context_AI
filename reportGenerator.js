// reportGenerator.js
// SPRINT 7: Accountability Mode (Tamper-Evident PDF Export)
// CONSTRAINTS: Pure JS (Assuming jspdf is available globally or imported via CDN), SHA-256 Hashing, ES6 Modules

/**
 * Helper to convert an ArrayBuffer to a Hex String
 */
function bufferToHex(buffer) {
    return Array.from(new Uint8Array(buffer))
        .map(b => b.toString(16).padStart(2, '0'))
        .join('');
}

/**
 * Helper to convert a string to an ArrayBuffer
 */
function stringToArrayBuffer(str) {
    const encoder = new TextEncoder();
    return encoder.encode(str);
}

/**
 * Generates a SHA-256 hash of the content
 * @param {string} content - The raw content to hash
 * @returns {Promise<string>} Hex representation of the hash
 */
async function generateHash(content) {
    const dataBuffer = stringToArrayBuffer(content);
    const hashBuffer = await crypto.subtle.digest("SHA-256", dataBuffer);
    return bufferToHex(hashBuffer);
}

/**
 * Generates a tamper-evident accountability report as a PDF.
 * Uses jspdf (must be loaded as a global script in the extension or imported).
 * 
 * @param {Object} metrics - Data to render (e.g., { focus: 85, discipline: 90, distraction: 15 })
 * @param {Object} buckets - Persona buckets (e.g., { Programming: 120, Medical: 0 })
 * @param {Array} recentEvents - Some sample history strings.
 */
export async function exportAccountabilityPDF(metrics, buckets, recentEvents) {
    // 1. Ensure jsPDF is available
    if (typeof window.jspdf === 'undefined' || typeof window.jspdf.jsPDF === 'undefined') {
        console.error("jsPDF library not found. Please ensure it is sourced in the HTML/manifest.");
        throw new Error("jsPDF missing");
    }

    const { jsPDF } = window.jspdf;
    const doc = new jsPDF();
    const timestamp = new Date().toISOString();

    // 2. Build the Raw Content String for cryptographic hashing
    const rawContent = JSON.stringify({
        generatedAt: timestamp,
        metrics,
        buckets,
        recentEvents
    });

    // 3. Generate Tamper-Evident Hash (SHA-256)
    const contentHash = await generateHash(rawContent);

    const t = (key) => chrome.i18n.getMessage(key) || key;

    // --- PDF RENDERING STRUCTURE ---
    // --- HIGHEST STANDARD PDF RENDERING ---
    // Background and Header
    doc.setFillColor(15, 23, 42); // Dark slate header
    doc.rect(0, 0, 210, 45, 'F');

    doc.setTextColor(255, 255, 255);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(22);
    doc.text(t('pdfTitle') || "LIFE CONTEXT AI", 20, 20);

    doc.setFontSize(12);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(148, 163, 184); // Slate 400
    doc.text(t('pdfSubtitle') || "IMMUTABLE ACCOUNTABILITY REPORT", 20, 28);

    doc.setFontSize(10);
    doc.text(`${t('pdfGeneratedAt') || "GENERATED:"} ${timestamp}`, 20, 36);

    // Cryptographic Hash Box
    doc.setFillColor(241, 245, 249); // Slate 100
    doc.rect(20, 50, 170, 25, 'F');
    doc.setDrawColor(203, 213, 225); // Slate 300

    doc.setTextColor(51, 65, 85); // Slate 700
    doc.setFontSize(10);
    doc.setFont("helvetica", "bold");
    doc.text(t('pdfSignatureHeader') || "SHA-256 CRYPTOGRAPHIC SIGNATURE", 25, 58);

    doc.setFont("courier", "bold");
    doc.setTextColor(15, 23, 42);
    doc.text(`${contentHash}`, 25, 68);

    // Core Metrics
    doc.setFont("helvetica", "bold");
    doc.setFontSize(16);
    doc.setTextColor(15, 23, 42);
    doc.text(t('pdfCoreMetrics') || "CORE METRICS", 20, 95);
    doc.setDrawColor(226, 232, 240);
    doc.line(20, 98, 190, 98);

    doc.setFontSize(14);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(51, 65, 85);
    doc.text(`${t('pdfFocus') || "Focus:"} ${metrics.focus}%`, 20, 110);
    doc.text(`${t('pdfDiscipline') || "Discipline:"} ${metrics.discipline}%`, 80, 110);
    doc.text(`${t('pdfDistraction') || "Distraction:"} ${metrics.distraction}%`, 140, 110);

    // Persona Buckets
    doc.setFontSize(16);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(15, 23, 42);
    doc.text(t('pdfDominantPersona') || "DOMINANT PERSONA ACTIVITIES", 20, 130);
    doc.line(20, 133, 190, 133);

    doc.setFontSize(12);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(51, 65, 85);
    let yPos = 145;
    for (const [persona, score] of Object.entries(buckets)) {
        if (score > 0) {
            const localizedPersona = t(`persona${persona}`) || persona;
            doc.text(`${localizedPersona}`, 25, yPos);
            doc.setFont("helvetica", "bold");
            doc.text(`${score} ${t('pdfEvents') || "Events"}`, 100, yPos);
            doc.setFont("helvetica", "normal");
            yPos += 8;
        }
    }

    // Recent Events (Log)
    yPos += 10;
    doc.setFontSize(16);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(15, 23, 42);
    doc.text(t('pdfEventLogHeader') || "SEMANTIC EVENT LOG", 20, yPos);
    doc.line(20, yPos + 3, 190, yPos + 3);

    doc.setFontSize(10);
    doc.setFont("courier", "normal");
    doc.setTextColor(71, 85, 105);
    yPos += 12;
    recentEvents.slice(0, 15).forEach((eventString) => {
        if (yPos > 270) {
            doc.addPage();
            yPos = 20;
        }
        const lines = doc.splitTextToSize(`> ${eventString}`, 160);

        // Draw small grey background for logs
        doc.setFillColor(248, 250, 252);
        doc.rect(20, yPos - 4, 170, (lines.length * 5) + 2, 'F');

        doc.text(lines, 25, yPos);
        yPos += (lines.length * 5) + 4;
    });

    // Footer
    doc.setFontSize(9);
    doc.setFont("helvetica", "italic");
    doc.setTextColor(148, 163, 184); // Slate 400
    doc.text(t('pdfFooter') || "Produced by aNTI gRAVITY Context Intelligence System", 105, 290, null, null, "center");

    // 4. Save the PDF to the user's local filesystem automatically
    const prefix = t('pdfReportFilenamePrefix') || "LifeContext_Report_";
    doc.save(`${prefix}${Date.now()}.pdf`);

    return {
        hash: contentHash,
        timestamp
    };
}
