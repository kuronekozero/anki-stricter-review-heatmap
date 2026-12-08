import { Download, ExternalLink } from 'lucide-react';
import { useState } from 'react';
import {
  ADDON_VERSION,
  buildZipArchive,
  generateAddonFiles,
} from './utils/ankiAddonGenerator';

const ANKIWEB_LOGIN_URL = 'https://ankiweb.net/account/login';
const ANKIWEB_ADDONS_URL = 'https://ankiweb.net/shared/addons';

interface TutorialStep {
  num: string;
  title: string;
  body: string;
  details?: ReadonlyArray<{ label: string; value: string }>;
}

const PUBLISHING_STEPS: ReadonlyArray<TutorialStep> = [
  {
    num: '01.',
    title: 'Download and test the add-on locally in Anki',
    body: 'Download the latest package using the button above. In Anki Desktop, open Tools → Add-ons → Install from file..., select stricter_review_heatmap.ankiaddon, and restart Anki to confirm the heatmap and Tools → Stricter Review Heatmap Settings... open cleanly.',
  },
  {
    num: '02.',
    title: 'Sign in to your AnkiWeb account',
    body: 'Open AnkiWeb Login and sign in with the account that will own the public listing. AnkiWeb links all future updates and user reviews to this author account.',
    details: [{ label: 'Login page', value: ANKIWEB_LOGIN_URL }],
  },
  {
    num: '03.',
    title: 'Open the Shared Add-ons Share page',
    body: 'Visit the AnkiWeb Shared Add-ons directory while signed in and click Share (or Upload) near the top of the page to create a new add-on listing.',
    details: [{ label: 'Add-ons list', value: ANKIWEB_ADDONS_URL }],
  },
  {
    num: '04.',
    title: 'Enter the listing metadata and upload the package',
    body: 'Fill in the listing form with the details below and upload stricter_review_heatmap.ankiaddon. If your browser or AnkiWeb upload picker asks for a .zip extension, rename stricter_review_heatmap.ankiaddon to stricter_review_heatmap.zip — all six add-on files sit directly at the archive root.',
    details: [
      { label: 'Title', value: 'Stricter Review Heatmap' },
      { label: 'Package ID', value: 'stricter_review_heatmap' },
      { label: 'Anki support', value: 'Anki 2.1.50+ (Qt6 & Qt5)' },
      { label: 'Current version', value: ADDON_VERSION },
    ],
  },
  {
    num: '05.',
    title: 'Push future updates to existing users',
    body: 'When a newer version is released here, download the fresh .ankiaddon file, open your published add-on page on AnkiWeb while signed in, and upload the new archive under Edit / New Version. Users who installed via your AnkiWeb code will receive the update automatically through Tools → Add-ons → Check for Updates.',
  },
];

export default function App() {
  const [lastDownloadedAt, setLastDownloadedAt] = useState<string | null>(null);

  const handleDownloadAddon = () => {
    const addonFiles = generateAddonFiles();
    const zipBytes = buildZipArchive(
      addonFiles.map((file) => ({ name: file.name, content: file.content }))
    );
    const blob = new Blob([zipBytes.buffer as ArrayBuffer], {
      type: 'application/octet-stream',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'stricter_review_heatmap.ankiaddon';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    setLastDownloadedAt(
      new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    );
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="max-w-4xl mx-auto px-6 py-4 flex items-center justify-between gap-8">
          <span className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0">
            Stricter Review Heatmap
          </span>

          <a
            href={ANKIWEB_ADDONS_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
          >
            <span>AnkiWeb Add-ons</span>
            <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
          </a>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-6 py-12 sm:py-16 space-y-16">
        <section className="space-y-6">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
              <span className="font-mono tabular-nums">v{ADDON_VERSION}</span>
              <span aria-hidden="true">·</span>
              <span>Anki Desktop 2.1.50+</span>
              <span aria-hidden="true">·</span>
              <span>Package: stricter_review_heatmap.ankiaddon</span>
            </div>

            <h1 className="font-display text-4xl sm:text-5xl font-bold tracking-tight text-slate-900 text-balance">
              Stricter Review Heatmap
            </h1>

            <p className="max-w-2xl text-base leading-relaxed text-slate-600">
              An Anki Desktop add-on that enforces daily card, study-time, accuracy, and new-card goals before counting a day toward your streak, while rendering cleanly alongside existing heatmaps.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-4 pt-1">
            <button
              type="button"
              onClick={handleDownloadAddon}
              className="inline-flex items-center gap-2.5 px-6 py-3 rounded-lg bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800 active:bg-slate-950 transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900"
            >
              <Download className="w-4 h-4" aria-hidden="true" />
              <span>Download .ankiaddon (v{ADDON_VERSION})</span>
            </button>

            {lastDownloadedAt && (
              <span className="text-sm text-slate-600" role="status">
                Downloaded stricter_review_heatmap.ankiaddon ({lastDownloadedAt})
              </span>
            )}
          </div>
        </section>

        <section aria-labelledby="publish-guide-heading" className="pt-10 border-t border-slate-200 space-y-8">
          <div className="space-y-2">
            <h2
              id="publish-guide-heading"
              className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900"
            >
              How to Post to the AnkiWeb Shared Add-ons List
            </h2>
            <p className="max-w-2xl text-sm sm:text-base leading-relaxed text-slate-600">
              Follow these steps to publish Stricter Review Heatmap on AnkiWeb and distribute updates to Anki Desktop users.
            </p>
          </div>

          <ol className="divide-y divide-slate-200 border-t border-b border-slate-200">
            {PUBLISHING_STEPS.map((step) => (
              <li key={step.num} className="py-6 grid grid-cols-1 md:grid-cols-12 gap-4 md:gap-8">
                <div className="md:col-span-4 space-y-1">
                  <span className="font-mono text-sm font-semibold text-slate-400 tabular-nums">
                    {step.num}
                  </span>
                  <h3 className="font-display text-base font-semibold text-slate-900 leading-snug">
                    {step.title}
                  </h3>
                </div>

                <div className="md:col-span-8 space-y-3">
                  <p className="text-sm leading-relaxed text-slate-600">{step.body}</p>

                  {step.details && step.details.length > 0 && (
                    <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2 pt-2 border-t border-slate-100 text-xs">
                      {step.details.map((item) => (
                        <div key={item.label} className="flex items-baseline justify-between gap-3 sm:block">
                          <dt className="text-slate-500">{item.label}</dt>
                          <dd className="font-mono text-slate-900 break-all mt-0.5">
                            {item.value.startsWith('https://') ? (
                              <a
                                href={item.value}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="underline underline-offset-2 hover:text-slate-600"
                              >
                                {item.value}
                              </a>
                            ) : (
                              item.value
                            )}
                          </dd>
                        </div>
                      ))}
                    </dl>
                  )}
                </div>
              </li>
            ))}
          </ol>
        </section>
      </main>
    </div>
  );
}
