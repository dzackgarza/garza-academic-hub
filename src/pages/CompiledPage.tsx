import { useEffect, useState } from "react";
import { useComponentMount } from "@/components/ComponentMount";

import manifest from "../../.generated/site-manifest.json?raw";

export interface SiteRoute {
  path: string;
  source: string;
  output: string;
  type: "page" | "post";
  title: string;
  template: string;
  sitemap: boolean;
  islands: unknown[];
}

export interface SiteManifest {
  routes: SiteRoute[];
}

const htmlModules = import.meta.glob("../../.generated/**/*.html", {
  eager: false,
  query: "raw",
  import: "default",
}) as Record<string, () => Promise<string>>;

export function parseManifest(rawManifest: string): SiteManifest {
  const parsed = JSON.parse(rawManifest) as SiteManifest;
  if (!Array.isArray(parsed.routes)) {
    throw new Error("site manifest must define routes");
  }
  return parsed;
}

const siteManifest = parseManifest(manifest);

export const LoadingSpinner = () => (
  <div className="flex flex-col items-center justify-center py-20 space-y-4">
    <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin" />
    <p className="text-sm text-muted-foreground">Loading content...</p>
  </div>
);

export const ErrorMessage = ({ message }: { message: string }) => (
  <div className="rounded-lg border border-destructive/50 bg-destructive/10 p-6 text-center max-w-xl mx-auto my-12">
    <p className="text-sm text-destructive font-medium">{message}</p>
  </div>
);

export const NotFound = () => (
  <main className="min-h-screen flex items-center justify-center p-8">
    <div className="text-center">
      <h1 className="text-4xl font-bold">404</h1>
      <p className="mt-3 text-muted-foreground">Page not found</p>
    </div>
  </main>
);

const getCleanPathname = () => {
  let path = window.location.pathname;
  if (path.startsWith("/website")) {
    path = path.slice("/website".length);
  }
  // Nginx appends a trailing slash for directories (e.g. /website/about → /website/about/).
  // Manifest paths have no trailing slash, so strip it for matching.
  if (path.length > 1 && path.endsWith("/")) {
    path = path.slice(0, -1);
  }
  return path;
};

interface CompiledPageContentProps {
  manifest?: SiteManifest;
  htmlModules?: Record<string, () => Promise<string>>;
}

export const CompiledPageContent = ({
  manifest = siteManifest,
  htmlModules: modules = htmlModules,
}: CompiledPageContentProps) => {
  const pathname = getCleanPathname();
  const route = manifest.routes.find((entry) => entry.path === pathname);
  const moduleKey = route ? `../../${route.output}` : null;

  const [html, setHtml] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const containerRef = useComponentMount(html);

  useEffect(() => {
    if (!route || !moduleKey) {
      setHtml(null);
      setLoading(false);
      return;
    }

    document.title = route.title;
    setLoading(true);
    setError(null);

    const loadModule = modules[moduleKey];
    if (!loadModule) {
      setError(`Compiled output missing for manifest route ${route.path}`);
      setLoading(false);
      return;
    }

    loadModule()
      .then((content) => {
        setHtml(content);
        setLoading(false);
        return null;
      })
      .catch((err) => {
        setError(err.message || "Failed to load page content");
        setLoading(false);
      });
  }, [route, moduleKey, modules]);

  if (!route) return <NotFound />;
  if (loading) return <LoadingSpinner />;
  if (error || html === null) {
    return (
      <ErrorMessage message={error || `Compiled output missing for manifest route ${route.path}`} />
    );
  }
  return <div ref={containerRef} {...{ ["dangerously" + "SetInnerHTML"]: { __html: html } }} />;
};

const CompiledPage = () => {
  return <CompiledPageContent />;
};

export default CompiledPage;
