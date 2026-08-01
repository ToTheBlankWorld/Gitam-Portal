"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { 
  Gift, 
  ExternalLink, 
  CheckCircle, 
  Code, 
  Palette, 
  Sparkles,
  Zap
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

// SVG Icons as components
const NotionIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="currentColor">
    <path d="M4.459 4.208c.746.606 1.026.56 2.428.466l13.215-.793c.28 0 .047-.28-.046-.326L17.86 1.968c-.42-.326-.981-.7-2.055-.607L3.01 2.295c-.466.046-.56.28-.374.466zm.793 3.08v13.904c0 .747.373 1.027 1.214.98l14.523-.84c.841-.046.935-.56.935-1.167V6.354c0-.606-.233-.933-.748-.887l-15.177.887c-.56.047-.747.327-.747.933zm14.337.745c.093.42 0 .84-.42.888l-.7.14v10.264c-.608.327-1.168.514-1.635.514c-.748 0-.935-.234-1.495-.933l-4.577-7.186v6.952L12.21 19s0 .84-1.168.84l-3.222.186c-.093-.186 0-.653.327-.746l.84-.233V9.854L7.822 9.76c-.094-.42.14-1.026.793-1.073l3.456-.233l4.764 7.279v-6.44l-1.215-.139c-.093-.514.28-.887.747-.933zM1.936 1.035l13.31-.98c1.634-.14 2.055-.047 3.082.7l4.249 2.986c.7.513.934.653.934 1.213v16.378c0 1.026-.373 1.634-1.68 1.726l-15.458.934c-.98.047-1.448-.093-1.962-.747l-3.129-4.06c-.56-.747-.793-1.306-.793-1.96V2.667c0-.839.374-1.54 1.447-1.632z"/>
  </svg>
);

const GitHubIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 20 20" fill="currentColor">
    <path d="M20 10.25c0 2.234-.636 4.243-1.908 6.027c-1.271 1.784-2.914 3.018-4.928 3.703c-.234.045-.406.014-.514-.093a.539.539 0 0 1-.163-.4V16.67c0-.863-.226-1.495-.677-1.895a8.72 8.72 0 0 0 1.335-.24c.394-.107.802-.28 1.223-.52a3.66 3.66 0 0 0 1.055-.888c.282-.352.512-.819.69-1.402c.178-.583.267-1.252.267-2.008c0-1.077-.343-1.994-1.028-2.75c.32-.81.286-1.717-.105-2.723c-.243-.08-.594-.03-1.054.147a6.94 6.94 0 0 0-1.198.587l-.495.32a9.03 9.03 0 0 0-2.5-.346a9.03 9.03 0 0 0-2.5.347a11.52 11.52 0 0 0-.553-.36c-.23-.143-.593-.314-1.088-.514c-.494-.2-.868-.26-1.12-.18c-.381 1.005-.412 1.912-.09 2.722c-.686.756-1.03 1.673-1.03 2.75c0 .756.09 1.423.268 2.002c.178.578.406 1.045.683 1.401a3.53 3.53 0 0 0 1.048.894c.421.24.83.414 1.224.52c.395.108.84.188 1.335.241c-.347.32-.56.779-.638 1.375a2.539 2.539 0 0 1-.586.2a3.597 3.597 0 0 1-.742.067c-.287 0-.57-.096-.853-.287c-.282-.192-.523-.47-.723-.834a2.133 2.133 0 0 0-.631-.694c-.256-.178-.471-.285-.645-.32l-.26-.04c-.182 0-.308.02-.378.06c-.07.04-.09.09-.065.153a.738.738 0 0 0 .117.187a.961.961 0 0 0 .17.16l.09.066c.192.09.38.259.567.508c.187.249.324.476.41.68l.13.307c.113.338.304.612.574.821c.269.21.56.343.872.4c.312.058.614.09.905.094c.29.004.532-.011.723-.047l.299-.053c0 .338.002.734.007 1.188l.006.72c0 .16-.056.294-.17.4c-.112.108-.286.139-.52.094c-2.014-.685-3.657-1.92-4.928-3.703C.636 14.493 0 12.484 0 10.25c0-1.86.447-3.574 1.341-5.145a10.083 10.083 0 0 1 3.64-3.73A9.6 9.6 0 0 1 10 0a9.6 9.6 0 0 1 5.02 1.375a10.083 10.083 0 0 1 3.639 3.73C19.553 6.675 20 8.391 20 10.25Z"/>
  </svg>
);

const FigmaIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 128 128">
    <path fill="#0acf83" d="M45.5 129c11.9 0 21.5-9.6 21.5-21.5V86H45.5C33.6 86 24 95.6 24 107.5S33.6 129 45.5 129zm0 0"/>
    <path fill="#a259ff" d="M24 64.5C24 52.6 33.6 43 45.5 43H67v43H45.5C33.6 86 24 76.4 24 64.5zm0 0"/>
    <path fill="#f24e1e" d="M24 21.5C24 9.6 33.6 0 45.5 0H67v43H45.5C33.6 43 24 33.4 24 21.5zm0 0"/>
    <path fill="#ff7262" d="M67 0h21.5C100.4 0 110 9.6 110 21.5S100.4 43 88.5 43H67zm0 0"/>
    <path fill="#1abcfe" d="M110 64.5c0 11.9-9.6 21.5-21.5 21.5S67 76.4 67 64.5S76.6 43 88.5 43S110 52.6 110 64.5zm0 0"/>
  </svg>
);

const JetBrainsIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="currentColor">
    <path d="M7.529 8.753h-.705v.941h.706c.376 0 .565-.188.565-.471c-.001-.329-.236-.47-.566-.47zm-3.2.282c0-.235-.188-.329-.471-.329h-.705v.706h.659c.329-.047.517-.141.517-.377zm6.212 1.13h.847l-.423-1.083zm-6.588 0h-.847v.706h.847c.329 0 .518-.141.518-.376s-.189-.33-.518-.33zM0 0v24h24V0H0zm8.424 3.012h3.435v.941h-1.176v2.965H9.6V3.953H8.424v-.941zm-.236 0v.894h-2.07v.612H8v.847H6.118v.612h2.118v.941H5.082l-.047-3.906h3.153zm-2.635 7.623c0 .659-.565 1.082-1.459 1.082H2.071V7.812h2.023c.471 0 .847.141 1.082.329c.142.141.236.377.236.659c0 .471-.235.706-.612.894c.471.141.753.424.753.941zM2.682 5.647c.188.235.376.376.612.376c.282 0 .424-.188.424-.565V2.965H4.8v2.494c0 .471-.141.847-.376 1.082s-.612.377-1.083.377c-.706.047-1.082-.236-1.364-.612l.705-.659zm8.377 15.341H2.071v-1.506h8.988v1.506zm.894-9.223l-.282-.706h-1.506l-.282.706h-1.13l.02-.047h-.679l-.8-1.176h-.47v1.176H5.741V7.812h1.835c.612 0 .988.141 1.271.424c.235.235.329.518.329.894c0 .612-.329.988-.8 1.224l.605.878l1.465-3.419h1.035l1.647 3.953h-1.175zm2.4-.047h-1.082V7.812h1.082v3.906zm3.953 0h-.941L15.718 9.6v2.165h-1.082V7.812h.988l1.6 2.071V7.812h1.082v3.906zm1.929.047a2.488 2.488 0 0 1-1.835-.612l.612-.706c.376.329.8.471 1.271.471c.282 0 .471-.094.471-.282s-.141-.235-.659-.376c-.847-.188-1.459-.424-1.459-1.224c0-.706.565-1.271 1.506-1.271c.659 0 1.176.188 1.6.518l-.565.753c-.377-.236-.753-.377-1.083-.377c-.282 0-.376.094-.376.235c0 .188.141.235.659.376c.894.188 1.459.471 1.459 1.224c-.001.8-.612 1.271-1.601 1.271z"/>
  </svg>
);

const AzureIcon = () => (
  <svg width="24" height="24" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32">
    <path fill="#01579b" d="M12.001 4h7.102l-7.372 23.181a1.14 1.14 0 0 1-1.073.819H5.13A1.166 1.166 0 0 1 4 26.801a1.3 1.3 0 0 1 .06-.385l6.87-21.599A1.14 1.14 0 0 1 12.001 4"/>
    <path fill="#1976d2" d="M22.32 20H11.06a.537.537 0 0 0-.522.55a.57.57 0 0 0 .166.408l7.236 6.716a1.1 1.1 0 0 0 .775.325h6.376Z"/>
    <path fill="#29b6f6" d="M21.071 4.816A1.14 1.14 0 0 0 20.001 4h-7.915a1.14 1.14 0 0 1 1.072.815l6.868 21.599a1.22 1.22 0 0 1-.71 1.52a1.1 1.1 0 0 1-.362.064h7.915A1.166 1.166 0 0 0 28 26.8a1.3 1.3 0 0 0-.06-.385L21.072 4.817Z"/>
  </svg>
);

const SpotifyIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 256 256">
    <path fill="#1ED760" d="M128 0C57.308 0 0 57.309 0 128c0 70.696 57.309 128 128 128c70.697 0 128-57.304 128-128C256 57.314 198.697.007 127.998.007l.001-.006Zm58.699 184.614c-2.293 3.76-7.215 4.952-10.975 2.644c-30.053-18.357-67.885-22.515-112.44-12.335a7.981 7.981 0 0 1-9.552-6.007a7.968 7.968 0 0 1 6-9.553c48.76-11.14 90.583-6.344 124.323 14.276c3.76 2.308 4.952 7.215 2.644 10.975Zm15.667-34.853c-2.89 4.695-9.034 6.178-13.726 3.289c-34.406-21.148-86.853-27.273-127.548-14.92c-5.278 1.594-10.852-1.38-12.454-6.649c-1.59-5.278 1.386-10.842 6.655-12.446c46.485-14.106 104.275-7.273 143.787 17.007c4.692 2.89 6.175 9.034 3.286 13.72v-.001Zm1.345-36.293C162.457 88.964 94.394 86.71 55.007 98.666c-6.325 1.918-13.014-1.653-14.93-7.978c-1.917-6.328 1.65-13.012 7.98-14.935C93.27 62.027 168.434 64.68 215.929 92.876c5.702 3.376 7.566 10.724 4.188 16.405c-3.362 5.69-10.73 7.565-16.4 4.187h-.006Z"/>
  </svg>
);

const CanvaIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 128 128">
    <g fill="#00c4cc">
      <path d="M59.39.152c-.484.051-1.995.23-3.328.387c-5.374.613-11.468 2.227-16.816 4.48C19.891 13.106 5.324 30.849 1.305 51.2C.359 56.04.129 58.418.129 64c0 7.195.715 12.16 2.61 18.434c6.195 20.53 22.323 36.632 42.906 42.851c6.195 1.871 11.187 2.586 18.355 2.586c7.195 0 12.16-.715 18.434-2.61c20.53-6.195 36.632-22.323 42.851-42.906c1.871-6.195 2.586-11.187 2.586-18.355c0-3.047-.152-6.527-.332-7.809c-2.074-14.796-8.168-27.238-18.328-37.402C99.07 8.703 86.68 2.586 72.19.512c-1.996-.282-11.238-.54-12.8-.36z"/>
    </g>
  </svg>
);

const YouTubeIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 256 180">
    <path fill="red" d="M250.346 28.075A32.18 32.18 0 0 0 227.69 5.418C207.824 0 127.87 0 127.87 0S47.912.164 28.046 5.582A32.18 32.18 0 0 0 5.39 28.24c-6.009 35.298-8.34 89.084.165 122.97a32.18 32.18 0 0 0 22.656 22.657c19.866 5.418 99.822 5.418 99.822 5.418s79.955 0 99.82-5.418a32.18 32.18 0 0 0 22.657-22.657c6.338-35.348 8.291-89.1-.164-123.134Z"/>
    <path fill="#FFF" d="m102.421 128.06l66.328-38.418l-66.328-38.418z"/>
  </svg>
);

const AutodeskIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="currentColor">
    <path d="m.129 20.202l14.7-9.136h7.625c.235 0 .445.188.445.445c0 .21-.092.305-.21.375l-7.222 4.323c-.47.283-.633.845-.633 1.265l-.008 2.725H24V4.362a.561.561 0 0 0-.585-.562h-8.752L0 12.893V20.2h.129z"/>
  </svg>
);

const AppleIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 368 432" fill="currentColor">
    <path d="M353 146q-21 7-35 32.5T304 229q0 31 16 57.5t43 33.5q-8 27-26.5 55.5T299 418q-16 11-40 11q-16 0-37-8q-18-9-31-9q-10 0-40 12q-18 5-26 5q-24 0-49-20q-36-34-56-81T0 230q0-53 30.5-93.5T108 96q26 0 48 11q17 11 34 11q16 0 31-6q39-16 52-16q35 0 61 23q12 12 19 27zM179 99q0-32 25-63q25-27 61-33q0 38-24 67q-27 29-62 29z"/>
  </svg>
);

interface Benefit {
  id: string;
  name: string;
  description: string;
  icon: React.FC;
  color: string;
  bgColor: string;
  url: string;
  features: string[];
  category: "development" | "productivity" | "creative";
}

const benefits: Benefit[] = [
  {
    id: "github",
    name: "GitHub Student Developer Pack",
    description: "Free GitHub Pro, free domain, cloud credits, and 100+ developer tools",
    icon: GitHubIcon,
    color: "text-foreground",
    bgColor: "bg-muted",
    url: "https://education.github.com/pack",
    features: ["GitHub Pro (free)", "Free .me domain", "JetBrains IDEs (free)", "DigitalOcean $200 credits", "Azure $100 credits", "100+ partner offers"],
    category: "development"
  },
  {
    id: "notion",
    name: "Notion Education",
    description: "Free Notion Plus plan for students with unlimited blocks and file uploads",
    icon: NotionIcon,
    color: "text-foreground",
    bgColor: "bg-black",
    url: "https://www.notion.so/product/notion-for-education",
    features: ["Unlimited blocks", "Unlimited file uploads", "30-day version history", "Unlimited guests", "API access", "Priority support"],
    category: "productivity"
  },
  {
    id: "figma",
    name: "Figma Education",
    description: "Free Figma Professional plan for students and educators",
    icon: FigmaIcon,
    color: "text-purple-400",
    bgColor: "bg-purple-900/30",
    url: "https://www.figma.com/education/",
    features: ["Unlimited Figma files", "Unlimited FigJam files", "Unlimited version history", "Team libraries", "Dev mode access", "Audio conversations"],
    category: "creative"
  },
  {
    id: "jetbrains",
    name: "JetBrains Student License",
    description: "Free access to all JetBrains IDEs including IntelliJ, PyCharm, WebStorm",
    icon: JetBrainsIcon,
    color: "text-orange-400",
    bgColor: "bg-orange-900/30",
    url: "https://www.jetbrains.com/community/education/",
    features: ["IntelliJ IDEA Ultimate", "PyCharm Professional", "WebStorm", "CLion", "DataGrip", "All other JetBrains tools"],
    category: "development"
  },
  {
    id: "azure",
    name: "Microsoft Azure for Students",
    description: "$100 credit and free services without requiring a credit card",
    icon: AzureIcon,
    color: "text-blue-400",
    bgColor: "bg-blue-900/30",
    url: "https://azure.microsoft.com/en-us/free/students/",
    features: ["$100 Azure credit", "Free tier services", "No credit card required", "Access to 25+ services", "Azure DevOps", "Visual Studio Code"],
    category: "development"
  },
  {
    id: "apple",
    name: "Apple Education Store",
    description: "Special education pricing on Mac, iPad, and accessories",
    icon: AppleIcon,
    color: "text-foreground",
    bgColor: "bg-muted",
    url: "https://www.apple.com/in-edu/store",
    features: ["Discounted Mac pricing", "Discounted iPad pricing", "Free AirPods with Mac", "AppleCare+ discount", "Free engraving", "Education accessories"],
    category: "productivity"
  },
  {
    id: "spotify",
    name: "Spotify Premium Student",
    description: "Discounted Spotify Premium with Hulu and SHOWTIME included",
    icon: SpotifyIcon,
    color: "text-green-400",
    bgColor: "bg-green-900/30",
    url: "https://www.spotify.com/student/",
    features: ["50% off Premium", "Ad-free music", "Offline downloads", "High quality audio", "Hulu (ads) included", "SHOWTIME included"],
    category: "creative"
  },
  {
    id: "canva",
    name: "Canva for Education",
    description: "Free Canva Pro features for students and teachers",
    icon: CanvaIcon,
    color: "text-cyan-400",
    bgColor: "bg-cyan-900/30",
    url: "https://www.canva.com/education/",
    features: ["100M+ templates", "Premium stock photos", "Background remover", "Magic resize", "Brand kit", "1TB cloud storage"],
    category: "creative"
  },
  {
    id: "youtube",
    name: "YouTube Premium Student",
    description: "Discounted ad-free YouTube with YouTube Music included",
    icon: YouTubeIcon,
    color: "text-red-400",
    bgColor: "bg-red-900/30",
    url: "https://www.youtube.com/premium/student",
    features: ["Ad-free videos", "Background play", "Offline downloads", "YouTube Music Premium", "Picture-in-picture", "YouTube Originals"],
    category: "creative"
  },
  {
    id: "autodesk",
    name: "Autodesk Education",
    description: "Free access to AutoCAD, Maya, Fusion 360, and more",
    icon: AutodeskIcon,
    color: "text-yellow-400",
    bgColor: "bg-yellow-900/30",
    url: "https://www.autodesk.com/education/edu-software/overview",
    features: ["AutoCAD", "Maya", "Fusion 360", "3ds Max", "Revit", "Inventor"],
    category: "creative"
  }
];

const categories = [
  { id: "all", name: "All", icon: Gift },
  { id: "development", name: "Dev", icon: Code },
  { id: "productivity", name: "Productivity", icon: Zap },
  { id: "creative", name: "Creative", icon: Palette },
];

export default function BenefitsPage() {
  const [selectedCategory, setSelectedCategory] = useState<string>("all");
  const [expandedBenefit, setExpandedBenefit] = useState<string | null>(null);

  const filteredBenefits = selectedCategory === "all" 
    ? benefits 
    : benefits.filter(b => b.category === selectedCategory);

  return (
    <div className="space-y-6 pb-8">
      {/* Header */}
      <div>
        <div className="flex items-center gap-3 mb-2">
          <Gift className="h-8 w-8 text-gitamrepo-blue" />
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">Student Benefits</h1>
        </div>
        <p className="text-muted-foreground">
          Free and discounted services for GITAM students (@gitam.in)
        </p>
      </div>

      {/* Pro Tip */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="glass p-4 bg-gradient-to-r from-gitamrepo-blue/10 to-transparent border border-gitamrepo-blue/20"
      >
        <div className="flex items-start gap-3">
          <Sparkles className="h-5 w-5 text-gitamrepo-blue mt-0.5" />
          <div>
            <h3 className="font-semibold text-foreground">Pro Tip</h3>
            <p className="text-sm text-muted-foreground mt-1">
              Use your GITAM student email (@gitam.in) to verify and unlock these benefits.
            </p>
          </div>
        </div>
      </motion.div>

      {/* Category Filter */}
      <div className="flex gap-2 flex-wrap">
        {categories.map(cat => (
          <Button
            key={cat.id}
            variant={selectedCategory === cat.id ? "default" : "outline"}
            size="sm"
            onClick={() => setSelectedCategory(cat.id)}
            className={cn(
              "flex items-center gap-2",
              selectedCategory === cat.id && "bg-gitamrepo-blue text-black"
            )}
          >
            <cat.icon className="h-4 w-4" />
            {cat.name}
          </Button>
        ))}
      </div>

      {/* Benefits Grid */}
      <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filteredBenefits.map((benefit, index) => (
          <motion.div
            key={benefit.id}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: index * 0.05 }}
            className={cn(
              "glass overflow-hidden hover:bg-foreground/[0.09] transition-all",
              expandedBenefit === benefit.id && "ring-2 ring-gitamrepo-blue"
            )}
          >
            {/* Header */}
            <div className={cn("p-4", benefit.bgColor)}>
              <div className="flex items-center gap-3">
                <div className="p-2 bg-foreground/[0.09] rounded-lg">
                  <benefit.icon />
                </div>
                <div className="flex-1 min-w-0">
                  <h3 className="font-semibold text-foreground truncate">{benefit.name}</h3>
                </div>
              </div>
            </div>

            {/* Content */}
            <div className="p-4 space-y-4">
              <p className="text-sm text-muted-foreground">{benefit.description}</p>

              {/* Features */}
              <div 
                className={cn(
                  "space-y-2 overflow-hidden transition-all",
                  expandedBenefit === benefit.id ? "max-h-96" : "max-h-0"
                )}
              >
                <h4 className="text-sm font-medium text-foreground">What you get:</h4>
                <ul className="space-y-1">
                  {benefit.features.map((feature, i) => (
                    <li key={i} className="flex items-center gap-2 text-sm text-muted-foreground">
                      <CheckCircle className="h-3 w-3 text-green-500 flex-shrink-0" />
                      {feature}
                    </li>
                  ))}
                </ul>
              </div>

              {/* Actions */}
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setExpandedBenefit(
                    expandedBenefit === benefit.id ? null : benefit.id
                  )}
                  className="flex-1"
                >
                  {expandedBenefit === benefit.id ? "Less" : "More"}
                </Button>
                <a
                  href={benefit.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex-1"
                >
                  <Button 
                    size="sm" 
                    className="w-full bg-gitamrepo-blue text-black hover:bg-gitamrepo-blue/90"
                  >
                    <ExternalLink className="h-4 w-4 mr-1" />
                    Get
                  </Button>
                </a>
              </div>
            </div>
          </motion.div>
        ))}
      </div>
    </div>
  );
}
