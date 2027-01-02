import type { Metadata } from "next";
import { brand, siteUrl } from "./brand";
import { getCategory, toolPath, type Tool } from "./catalog";
import { cardPath, destinations, tagline } from "./public-pages";

export const absolute = (path: string) => new URL(path, siteUrl).href;
export function pageMetadata(
  path: string,
  title: string,
  description: string,
  alt = title,
  localFile = false,
): Metadata {
  const url = absolute(path);
  const headline = title.includes(brand) ? title : title + " | " + brand;
  const socialTitle =
    path === "/"
      ? brand + " Tools · " + tagline + " for PDFs, photos, code and data"
      : headline + " · " + tagline;
  const socialDescription =
    localFile &&
    !/without uploading|stays? (?:in|on)|without an upload/i.test(description)
      ? "Files stay on your device. " + description
      : description;
  const image = {
    url: absolute(cardPath(path)),
    width: 1200,
    height: 630,
    alt: brand + " · " + tagline + " · " + alt,
    type: "image/jpeg",
  };
  return {
    title: { absolute: headline },
    description,
    alternates: { canonical: url },
    robots: { index: true, follow: true, "max-image-preview": "large" },
    openGraph: {
      title: socialTitle,
      description: socialDescription,
      url,
      siteName: brand + " Tools",
      type: "website",
      locale: "en_US",
      images: [image],
    },
    twitter: {
      card: "summary_large_image",
      title: socialTitle,
      description: socialDescription,
      images: [image],
    },
  };
}
export function destinationMetadata(path: keyof typeof destinations) {
  const [title, description, alt] = destinations[path];
  const metadata = pageMetadata(path, title, description, alt);
  if (path === "/workbench" || path === "/community")
    metadata.robots = { index: false, follow: true };
  return metadata;
}

const featured: Record<string, [string, string]> = {
  "pdf-merge": [
    "Merge PDF Files Online",
    "Combine up to 12 PDFs into one document. Add files one at a time, reorder them and download the merged PDF without uploading your documents.",
  ],
  "pdf-editor": [
    "Free Online PDF Editor",
    "Edit text, add signatures, highlight content and organize pages. Save a new PDF or export selected pages as documents or images.",
  ],
  "pdf-sign": [
    "Sign a PDF Online",
    "Draw, type or import a signature, position it on a PDF page and save a signed copy in your browser.",
  ],
  "image-convert": [
    "Image Converter for PNG, JPG, WebP and BMP",
    "Convert up to eight images at once. Open PNG, JPEG, WebP, BMP or the first frame of a GIF and save a new image in your browser.",
  ],
  "xlsx-to-csv": [
    "Excel and ODS to CSV Converter",
    "Open an XLSX or ODS workbook, pick a sheet, preview the data and download its saved values as a CSV file.",
  ],
  "docx-text-extractor": [
    "Extract Text from DOCX and ODT",
    "Read the main text of a Word or OpenDocument file, copy paragraphs or download a text file in your browser.",
  ],
  "word-count": [
    "Word and Character Counter",
    "Count words, characters and sentences or estimate reading time as you check a draft. Compare multiple texts using batch processing.",
  ],
  "json-format": [
    "JSON Formatter and Validator",
    "Format JSON with readable indentation, check for syntax errors and copy the result. Your data stays in the browser.",
  ],
};
export function toolMetadata(tool: Tool) {
  const [title, description] = featured[tool.id] ?? [
    tool.title,
    tool.description,
  ];
  const category = getCategory(tool.category)!;
  const summary =
    description.toLowerCase().includes(tool.title.toLowerCase()) ||
    description.length + tool.title.length > 165
      ? description
      : tool.title + ". " + description;
  return pageMetadata(
    toolPath(tool.id),
    title,
    featured[tool.id] ? description : summary,
    category.name + " · " + tool.title,
    tool.input === "file",
  );
}
export function breadcrumbs(items: [string, string][]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map(([name, path], i) => ({
      "@type": "ListItem",
      position: i + 1,
      name,
      item: absolute(path),
    })),
  };
}
export function jsonLd(value: unknown) {
  return { __html: JSON.stringify(value).replace(/</g, "\\u003c") };
}
