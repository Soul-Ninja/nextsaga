import { REPO_URL } from '../lib/site';

/**
 * A link to star Nextsaga on GitHub. Deliberately a plain link: no GitHub script or star count is loaded, so visitors
 * make no request to GitHub until they click.
 */
export function GitHubStar({ className, label }: { className: string; label: string }) {
  return (
    <a href={REPO_URL} rel="noopener noreferrer" className={className}>
      <svg viewBox="0 0 16 16" width="18" height="18" aria-hidden="true" focusable="false"><path className="gh-mark" d="M8 0c4.42 0 8 3.58 8 8a8.01 8.01 0 0 1-5.45 7.59c-.4.08-.55-.17-.55-.38 0-.27.01-1.13.01-2.2 0-.75-.25-1.23-.54-1.48 1.78-.2 3.65-.88 3.65-3.95 0-.88-.31-1.59-.82-2.15.08-.2.36-1.02-.08-2.12 0 0-.67-.22-2.2.82a7.6 7.6 0 0 0-4 0c-1.53-1.03-2.2-.82-2.2-.82-.44 1.1-.16 1.92-.08 2.12-.51.56-.82 1.28-.82 2.15 0 3.06 1.86 3.75 3.64 3.95-.23.2-.44.55-.51 1.07-.46.21-1.61.55-2.33-.66-.15-.24-.6-.83-1.23-.82-.67.01-.27.38.01.53.34.19.73.9.82 1.13.16.45.68 1.31 2.69.94 0 .67.01 1.3.01 1.49 0 .21-.15.45-.55.38A8 8 0 0 1 0 8c0-4.42 3.58-8 8-8Z" /></svg>
      <span className="gh-label">{label}</span>
      {!label.includes('GitHub') && <span className="sr-only"> Nextsaga on GitHub</span>}
      <svg className="star" viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" focusable="false"><path d="m12 3.5 2.6 5.3 5.9.9-4.3 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z" /></svg>
    </a>
  );
}
