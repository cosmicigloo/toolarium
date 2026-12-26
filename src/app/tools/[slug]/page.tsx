import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ToolShell } from "@/components/tool-shell";
import { ToolRunner } from "@/components/tools/tool-runner";
import { absoluteUrl, siteConfig } from "@/content/site";
import { getCategory, getTool, getToolTitle, tools } from "@/content/tools";

type ToolPageProps = {
  params: Promise<{ slug: string }>;
};

export const dynamicParams = false;

export function generateStaticParams() {
  return tools.map((tool) => ({ slug: tool.slug }));
}

export async function generateMetadata({ params }: ToolPageProps): Promise<Metadata> {
  const { slug } = await params;
  const tool = getTool(slug);
  if (!tool) return {};
  const title = getToolTitle(tool);
  const canonical = absoluteUrl(`/tools/${tool.slug}/`);
  return {
    title: `${title} — Free & Private`,
    description: tool.description,
    keywords: tool.keywords,
    alternates: { canonical },
    openGraph: {
      title: `${title} — ${siteConfig.name}`,
      description: tool.description,
      url: canonical,
      type: "website",
      images: [{ url: absoluteUrl("/og.png"), width: 1200, height: 630, alt: `${siteConfig.name} — ${siteConfig.tagline}` }],
    },
    twitter: {
      card: "summary_large_image",
      title: `${title} — ${siteConfig.name}`,
      description: tool.description,
      images: [absoluteUrl("/og.png")],
    },
  };
}

export default async function ToolPage({ params }: ToolPageProps) {
  const { slug } = await params;
  const tool = getTool(slug);
  if (!tool) notFound();

  const category = getCategory(tool.category);
  const title = getToolTitle(tool);
  const canonical = absoluteUrl(`/tools/${tool.slug}/`);

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebApplication",
        name: `${title} — ${siteConfig.name}`,
        url: canonical,
        description: tool.description,
        applicationCategory: "UtilitiesApplication",
        operatingSystem: "Any modern browser",
        browserRequirements: "Requires JavaScript. Works in Chrome, Edge, Firefox and Safari.",
        isAccessibleForFree: true,
        offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
        author: { "@type": "Person", name: siteConfig.creator.name, url: siteConfig.creator.url },
        publisher: { "@type": "Person", name: siteConfig.creator.name, url: siteConfig.creator.url },
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Home", item: absoluteUrl("/") },
          { "@type": "ListItem", position: 2, name: "Tools", item: absoluteUrl("/tools/") },
          { "@type": "ListItem", position: 3, name: category.name, item: absoluteUrl(`/tools/?category=${category.id}`) },
          { "@type": "ListItem", position: 4, name: title, item: canonical },
        ],
      },
      {
        "@type": "HowTo",
        name: `How to use ${title}`,
        step: tool.howTo.map((step, index) => ({
          "@type": "HowToStep",
          position: index + 1,
          text: step,
        })),
      },
    ],
  };

  return (
    <>
      <ToolShell tool={tool}>
        <ToolRunner slug={tool.slug} />
      </ToolShell>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }}
      />
    </>
  );
}
