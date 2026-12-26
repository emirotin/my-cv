const SITE_TITLE = "Eugene Mirotin - CV Assistant";
const SITE_DESCRIPTION =
  "Eugene Mirotin, applied AI and full-stack engineer building autonomous agents. CV with an interactive in-browser AI assistant.";
const SITE_URL = "https://cv.mirotin.online/";
const CV_URL = `${SITE_URL}cv/`;
const SITE_IMAGE = `${SITE_URL}images/me.jpg`;
const PERSON_JSON_LD = JSON.stringify({
  "@context": "https://schema.org",
  "@type": "Person",
  "@id": `${SITE_URL}#person`,
  name: "Eugene Mirotin",
  jobTitle: "Staff Software Engineer",
  description:
    "Applied AI and full-stack engineer building autonomous agents and the systems that make them safe and dependable.",
  url: SITE_URL,
  image: SITE_IMAGE,
  mainEntityOfPage: CV_URL,
  sameAs: ["https://github.com/emirotin"],
  address: { "@type": "PostalAddress", addressLocality: "Tallinn", addressCountry: "EE" },
  worksFor: { "@type": "Organization", name: "Speechify" },
  alumniOf: { "@type": "CollegeOrUniversity", name: "Belarusian State University" },
  knowsAbout: [
    "AI agents",
    "Agent harnesses",
    "Computer use",
    "Human-in-the-loop systems",
    "LLM evals",
    "TypeScript",
    "Node.js",
    "React",
    "PostgreSQL",
    "Temporal",
  ],
});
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
  PERSON_JSON_LD,
  SITE_DESCRIPTION,
  SITE_IMAGE,
  SITE_TITLE,
  SITE_URL,
};
