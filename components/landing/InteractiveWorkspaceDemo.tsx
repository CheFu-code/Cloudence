import { WorkspaceDemoClient } from "./WorkspaceDemoClient";
import styles from "./landing.module.css";
export function InteractiveWorkspaceDemo() {
  return (
    <section
      id="interactive-demo"
      aria-labelledby="demo-heading"
      className={styles.demoSection}
    >
      <div className={styles.demoInner}>
        <div className={styles.sectionHeading}>
          <div>
            <h2 id="demo-heading">Explore the Cloudence workspace.</h2>
          </div>
          <p>
            Make yourself at home. Browse sample files, search, and try a
            simulated upload. This demo does not save your files.
          </p>
        </div>
        <div className={styles.demoFrame}>
          <WorkspaceDemoClient />
        </div>
      </div>
    </section>
  );
}
