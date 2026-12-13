import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import Logo from "@/components/Logo";

const Privacy = () => (
  <div className="min-h-screen bg-paper text-ink">
    <header className="sticky top-0 z-50 border-b border-hairline bg-paper/90 backdrop-blur-sm">
      <div className="mx-auto flex h-16 max-w-3xl items-center justify-between px-6">
        <Logo />
        <Link
          to="/"
          className="inline-flex h-8 items-center gap-2 rounded-lg px-3 text-sm text-ink-2 transition-colors hover:bg-raised hover:text-ink"
        >
          <ArrowLeft className="h-4 w-4" strokeWidth={1.5} />
          Home
        </Link>
      </div>
    </header>

    <main className="mx-auto max-w-3xl px-6 py-16 md:py-24">
      <h1 className="font-serif text-[40px] font-normal leading-[1.1] tracking-[-0.02em] md:text-5xl">Privacy policy</h1>
      <p className="mt-3 font-mono text-xs text-ink-3">Last updated January 4, 2026</p>

      <div className="margin-rule mt-10">
        <p className="text-sm font-medium text-ink">The short version</p>
        <p className="mt-2 text-[15px] leading-[1.7] text-ink-2">
          We do not collect, store, or transmit any of your personal data to our servers. Your API key and settings
          stay on your device. When you click "Summarize", that post's text is sent directly to the AI provider you
          selected.
        </p>
      </div>

      <div className="mt-12 space-y-10 text-[15px] leading-[1.7] text-ink-2">
            <Section title="Information we collect">
              <p>
                The Extension does <strong className="font-medium text-ink">not</strong> collect any personal information. 
                We do not have servers, databases, or any infrastructure to collect or store user data.
              </p>
            </Section>

            <Section title="Information stored locally">
              <p className="mb-4">
                The Extension stores the following data locally on your device using Chrome's built-in storage API:
              </p>
              <ul className="list-disc space-y-2 pl-5 marker:text-ink-3">
                <li>
                  <strong className="font-medium text-ink">API Keys:</strong> Your API keys for AI services (Groq, OpenAI, or Google Gemini) 
                  that you voluntarily provide. These are stored locally to authenticate requests to your chosen AI provider.
                </li>
                <li>
                  <strong className="font-medium text-ink">Preferences:</strong> Your selected AI provider and custom model settings.
                </li>
              </ul>
              <p className="mt-4">
                This data never leaves your device except when making API calls to the AI provider you have selected and configured.
              </p>
            </Section>

            <Section title="How your data is used">
              <p className="mb-4">Your locally stored API keys are used solely to:</p>
              <ul className="list-disc space-y-2 pl-5 marker:text-ink-3">
                <li>Authenticate requests to your chosen AI service provider (Groq, OpenAI, or Google Gemini)</li>
                <li>Generate summaries of LinkedIn posts when you click the "Summarize" button</li>
              </ul>
            </Section>

            <Section title="Third-party services">
              <p className="mb-4">
                When you use the Extension to summarize a post, the text content of that LinkedIn post is sent to your selected AI provider:
              </p>
              <ul className="list-disc space-y-2 pl-5 marker:text-ink-3">
                <li>
                  <strong className="font-medium text-ink">Groq:</strong>{' '}
                  <a href="https://groq.com/privacy-policy/" target="_blank" rel="noopener noreferrer" className="text-pencil-ink hover:underline">
                    Groq Privacy Policy
                  </a>
                </li>
                <li>
                  <strong className="font-medium text-ink">OpenAI:</strong>{' '}
                  <a href="https://openai.com/privacy/" target="_blank" rel="noopener noreferrer" className="text-pencil-ink hover:underline">
                    OpenAI Privacy Policy
                  </a>
                </li>
                <li>
                  <strong className="font-medium text-ink">Google Gemini:</strong>{' '}
                  <a href="https://policies.google.com/privacy" target="_blank" rel="noopener noreferrer" className="text-pencil-ink hover:underline">
                    Google Privacy Policy
                  </a>
                </li>
              </ul>
              <p className="mt-4">
                We recommend reviewing the privacy policies of these services to understand how they handle data.
              </p>
            </Section>

            <Section title="Data sharing">
              <p>
                We do <strong className="font-medium text-ink">not</strong> sell, trade, or transfer your information to third parties. 
                The only data transmission occurs directly between your browser and your selected AI provider.
              </p>
            </Section>

            <Section title="Data security">
              <p>
                Your API keys and preferences are stored using Chrome's secure local storage API. 
                This data is isolated to your browser profile and is not accessible to other extensions or websites.
              </p>
            </Section>

            <Section title="Data retention and deletion">
              <p className="mb-4">
                All data is stored locally on your device. You can delete your stored data at any time by:
              </p>
              <ul className="list-disc space-y-2 pl-5 marker:text-ink-3">
                <li>Clicking the "Remove" button next to your API key in the Extension popup</li>
                <li>Uninstalling the Extension (this removes all stored data)</li>
                <li>Clearing your browser's extension data through Chrome settings</li>
              </ul>
            </Section>

            <Section title="Children's privacy">
              <p>
                The Extension is not intended for use by children under the age of 13. 
                We do not knowingly collect any information from children.
              </p>
            </Section>

            <Section title="Changes to this policy">
              <p>
                We may update this Privacy Policy from time to time. Any changes will be reflected on this page 
                with an updated "Last updated" date.
              </p>
            </Section>

            <Section title="Contact">
              <p>
                If you have any questions about this Privacy Policy, please contact us by creating an issue 
                on our GitHub repository or reaching out through the Chrome Web Store listing.
              </p>
            </Section>
      </div>
    </main>

    <footer className="border-t border-hairline">
      <div className="mx-auto max-w-3xl px-6 py-8 text-sm text-ink-3">© {new Date().getFullYear()} Feedbite</div>
    </footer>
  </div>
);

const Section = ({ title, children }: { title: string; children: ReactNode }) => (
  <section>
    <h2 className="mb-3 text-[17px] font-medium text-ink">{title}</h2>
    {children}
  </section>
);

export default Privacy;
