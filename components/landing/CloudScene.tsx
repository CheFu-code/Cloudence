"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { useInView } from "motion/react";
import { Tilt, TiltContent } from "@animate-ui/react/primitives/effects/tilt";
import { Button } from "@animate-ui/react/primitives/buttons/button";
import { spring, useTempoTransition } from "@animate-ui/react/utils/motion";
import {
  ArrowUpRight,
  Check,
  FileText,
  ImageIcon,
  LockKeyhole,
  Music2,
  Pause,
  Play,
} from "lucide-react";
import styles from "./landing.module.css";

type MotionNavigator = Navigator & {
  deviceMemory?: number;
  connection?: EventTarget & { saveData?: boolean };
};

function SceneStage({
  active,
  children,
}: {
  active: boolean;
  children: ReactNode;
}) {
  const tiltTransition = useTempoTransition(spring.highlight);
  // Unmount the springs and pointer handlers completely when they cannot be used.
  if (!active) {
    return (
      <div className={styles.sceneTilt}>
        <div className={styles.sceneStage} aria-hidden="true">
          {children}
        </div>
      </div>
    );
  }
  return (
    <Tilt
      className={styles.sceneTilt}
      maxTilt={5}
      perspective={1000}
      transition={tiltTransition}
    >
      <TiltContent className={styles.sceneStage} aria-hidden="true">
        {children}
      </TiltContent>
    </Tilt>
  );
}

export function CloudScene() {
  const scene = useRef<HTMLDivElement>(null);
  const [paused, setPaused] = useState(false);
  const [tabVisible, setTabVisible] = useState(true);
  const [motionAllowed, setMotionAllowed] = useState(false);
  const visible = useInView(scene);
  useEffect(() => {
    const media = window.matchMedia(
      "(min-width: 1024px) and (hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)",
    );
    const device = navigator as MotionNavigator;
    const update = () => {
      setTabVisible(document.visibilityState === "visible");
      setMotionAllowed(
        media.matches &&
          !device.connection?.saveData &&
          (device.deviceMemory === undefined || device.deviceMemory > 4) &&
          (!device.hardwareConcurrency || device.hardwareConcurrency > 4),
      );
    };
    update();
    document.addEventListener("visibilitychange", update);
    media.addEventListener("change", update);
    device.connection?.addEventListener("change", update);
    return () => {
      document.removeEventListener("visibilitychange", update);
      media.removeEventListener("change", update);
      device.connection?.removeEventListener("change", update);
    };
  }, []);
  const running = motionAllowed && visible && tabVisible && !paused;
  return (
    <div
      className={styles.scene}
      ref={scene}
      data-paused={!running}
      data-motion={motionAllowed ? "full" : "static"}
    >
      <div className={styles.sceneGrid} aria-hidden="true" />
      <span className={styles.sceneLabel}>
        A HOME FOR EVERYTHING YOU CREATE
      </span>
      <SceneStage active={running}>
        <div className={styles.orbit} />
        <div className={styles.folderShadow} />
        <div className={styles.folderFloat}>
          <div className={styles.folderAssembly}>
            <div className={styles.folderBack} />
            <div className={styles.folderPaper}>
              <span />
              <span />
              <span />
              <i />
            </div>
            <div className={styles.folderPaperSecond} />
            <div className={styles.folderFront}>
              <span className={styles.folderCloud}>
                <svg viewBox="0 0 100 70" fill="none">
                  <path
                    d="M28 57H76C89 57 92 36 79 32C80 10 49 4 40 24C19 16 8 47 28 57Z"
                    stroke="currentColor"
                    strokeWidth="2.5"
                  />
                  <path
                    d="M51 30V47M44 40L51 47L58 40"
                    stroke="currentColor"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </span>
              <div>
                <span>Good things, kept together.</span>
                <strong>
                  My little universe <ArrowUpRight size={17} />
                </strong>
              </div>
              <span className={styles.folderEdge} />
            </div>
          </div>
        </div>
        <div className={`${styles.floatingFile} ${styles.photoFile}`}>
          <div className={styles.miniLandscape}>
            <span />
            <i />
          </div>
          <span>
            <ImageIcon size={13} /> Weekend away.jpg
          </span>
        </div>
        <div className={`${styles.floatingFile} ${styles.documentFile}`}>
          <span className={styles.documentIcon}>
            <FileText size={26} strokeWidth={1.4} />
          </span>
          <div>
            <strong>The next big idea</strong>
            <span>Document · 2.4 MB</span>
          </div>
        </div>
        <div className={`${styles.floatingFile} ${styles.audioFile}`}>
          <Music2 size={18} />
          <div className={styles.waveform}>
            {[12, 22, 16, 32, 24, 38, 18, 28, 16, 24, 10, 18].map(
              (height, i) => (
                <i key={i} style={{ height }} />
              ),
            )}
          </div>
        </div>
        <div className={styles.savedChip}>
          <span>
            <Check size={13} />
          </span>{" "}
          A little more organised.
        </div>
        <div className={styles.lockOrb}>
          <LockKeyhole size={20} strokeWidth={1.5} />
        </div>
        <span className={styles.sparkle}>✳</span>
      </SceneStage>
      <div className={styles.sceneFooter}>
        <span>
          <span className={styles.statusDot} /> YOUR FILES, IN A GOOD PLACE.
        </span>
        {motionAllowed && (
          <Button
            type="button"
            onClick={() => setPaused(!paused)}
            aria-label={paused ? "Resume 3D motion" : "Pause 3D motion"}
            aria-pressed={paused}
          >
            {paused ? <Play size={14} /> : <Pause size={14} />}
          </Button>
        )}
      </div>
    </div>
  );
}
