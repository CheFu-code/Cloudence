export const PLAY_STORE_URL =
  "https://play.google.com/store/apps/details?id=za.co.chefu.cloudence";

export const FAQS = [
  {
    q: "Can I use the same account on web and Android?",
    a: "Yes. Sign in with the same account to access your Cloudence files and storage plan on the website and in the Android app. A file you upload to your workspace is available when you open that account on your other device.",
  },
  {
    q: "What is included in the free plan?",
    a: "The free plan lets you store documents, images, audio, video, and other supported files. You can organise files into folders, search your workspace, and share files with other Cloudence accounts. Compare the plans on this page for storage allowances and additional features.",
  },
  {
    q: "How do I subscribe to a paid plan?",
    a: "Paid subscriptions are currently Android-only. Use Cloudence for Android to subscribe, renew, or cancel through Google Play. Sign in with the same account on the website to use your plan. Subscriptions cannot be purchased on the website or iOS.",
  },
  {
    q: "How large can an individual file be?",
    a: "Maximum file sizes depend on the format and your plan: up to 50 MB on Free, 100 MB on Pro, and 250 MB on Pro Plus. Smaller limits apply to SVGs, text and data, images, and office documents. The file-size table on this page lists the limits for each format and plan.",
  },
  {
    q: "Who can access a file I share?",
    a: "You can invite people by email, set an access expiry, and remove recipients in the sharing dialog. Recipients use their Cloudence accounts to open shared files. Pro Plus also supports password-protected links with expiry dates and download limits; anyone with the link and password can use them while they remain valid.",
  },
  {
    q: "Can I recover a deleted file or an older version?",
    a: "Deleted-file recovery depends on your plan: Pro provides 7 days and Pro Plus provides 30 days. The free plan does not include recovery. Pro Plus also keeps the last 5 file versions. Retained deleted files and older versions still count towards your storage until they are permanently removed.",
  },
  {
    q: "How does Cloudence protect uploads and account access?",
    a: "Cloudence uses account sign-in and checks file access on the server. Upload checks include malware scanning, blocked file types, and checks for exposed credentials. Supported photo uploads have embedded metadata removed, and SVGs are sanitised. Sharing settings let you expire or revoke access to files.",
  },
  {
    q: "Can I try Cloudence before creating an account?",
    a: "Yes. The interactive demo on this page lets you browse sample files, search, and simulate uploads and sharing. It uses sample data and does not upload or save your personal files. Create a free account when you are ready to use your own workspace.",
  },
];

export const FILE_SIZE_LIMITS = [
  { format: "SVG images", free: 5, pro: 10, plus: 25 },
  { format: "Text and data", free: 10, pro: 20, plus: 50 },
  { format: "Photos and images", free: 20, pro: 40, plus: 100 },
  { format: "PDFs and office documents", free: 25, pro: 50, plus: 125 },
  { format: "Other supported files", free: 50, pro: 100, plus: 250 },
];
