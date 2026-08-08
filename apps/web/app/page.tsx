import { getPublicEnvironment } from "../src/environment";

export default function Home() {
  const environment = getPublicEnvironment();

  return (
    <main className="status-card">
      <p className="eyebrow">Personal Finance</p>
      <h1>Web foundation is ready</h1>
      <p>
        This status page confirms the Next.js application is running. Financial features are not
        included in this milestone.
      </p>
      <dl>
        <div>
          <dt>Status</dt>
          <dd>Healthy</dd>
        </div>
        <div>
          <dt>Environment</dt>
          <dd>{environment.NEXT_PUBLIC_APP_ENV}</dd>
        </div>
      </dl>
    </main>
  );
}
