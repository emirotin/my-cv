const SITE_TITLE = "Eugene Mirotin - CV Assistant";
const SITE_DESCRIPTION =
  "Eugene Mirotin, applied AI and full-stack engineer building autonomous agents. CV with an interactive in-browser AI assistant.";
const SITE_URL = "https://cv.mirotin.online/";
const CV_URL = `${SITE_URL}cv/`;
const SITE_IMAGE = `${SITE_URL}images/me.jpg`;
const GOOGLE_SITE_VERIFICATION = "1a7IQKDRhoR_F_NmvHr3Njs5uB2rXhYaBBpswdcnQO4";
const GOOGLE_ANALYTICS_ID = "G-QJ225E7TQE";

const GOOGLE_ANALYTICS_SCRIPT = `
window.dataLayer = window.dataLayer || [];
function gtag(){dataLayer.push(arguments);}
gtag("js", new Date());
gtag("config", "${GOOGLE_ANALYTICS_ID}");
`;

export {
  CV_URL,
  GOOGLE_ANALYTICS_ID,
  GOOGLE_ANALYTICS_SCRIPT,
  GOOGLE_SITE_VERIFICATION,
  SITE_DESCRIPTION,
  SITE_IMAGE,
  SITE_TITLE,
  SITE_URL,
};
