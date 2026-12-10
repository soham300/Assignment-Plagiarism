import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { clearToken, fetchUserProfile, getToken } from '../utils/auth';

const wait = (ms) => new Promise((res) => setTimeout(res, ms));

function countUp(el, to, suffix = '', duration = 900) {
  if (!el) return;
  const t0 = performance.now();
  function tick(t) {
    const p = Math.min(1, (t - t0) / duration);
    const eased = 1 - Math.pow(1 - p, 3);
    el.textContent = Math.round(to * eased) + suffix;
    if (p < 1) requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
}

export default function HomePage({ onActiveSectionChange, onOpenAuth, showAlert }) {
  const rootRef = useRef(null);
  const toastTimerRef = useRef(null);
  const [toastMsg, setToastMsg] = useState('');
  const navigate = useNavigate();

  function showToast(msg) {
    setToastMsg(msg);
    clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToastMsg(''), 2800);
  }

  function handleDemoClick(e) {
    e.preventDefault();
    showToast('This is a homepage preview — accounts are not open yet.');
  }

  async function handleCheckAssignment(e) {
    e.preventDefault();
    const token = getToken();
    if (!token) {
      onOpenAuth('login');
      return;
    }
    try {
      await fetchUserProfile();
      navigate('/analyze');
    } catch (err) {
      if (err.status === 401) {
        clearToken();
        onOpenAuth('login');
        return;
      }
      showAlert(err.message || 'Cannot connect to the server. Please try again.', 'error');
    }
  }

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;

    let cancelled = false;
    const $ = (sel, ctx = root) => ctx.querySelector(sel);
    const $$ = (sel, ctx = root) => Array.from(ctx.querySelectorAll(sel));

    const spy = new IntersectionObserver(
      (entries) => {
        entries.forEach((en) => {
          if (en.isIntersecting && onActiveSectionChange) {
            onActiveSectionChange(en.target.id);
          }
        });
      },
      { rootMargin: '-40% 0px -55% 0px' },
    );
    ['home', 'features', 'how', 'teachers', 'students', 'about'].forEach((id) => {
      const el = document.getElementById(id);
      if (el) spy.observe(el);
    });

    const revealObs = new IntersectionObserver(
      (entries) => {
        entries.forEach((en) => {
          if (en.isIntersecting) {
            en.target.classList.add('in');
            revealObs.unobserve(en.target);
          }
        });
      },
      { threshold: 0.12 },
    );
    $$('.reveal').forEach((el) => revealObs.observe(el));

    const countObs = new IntersectionObserver(
      (entries) => {
        entries.forEach((en) => {
          if (!en.isIntersecting) return;
          const el = en.target;
          countUp(el, +el.dataset.count, el.dataset.suffix || '');
          countObs.unobserve(el);
        });
      },
      { threshold: 0.6 },
    );
    $$('[data-count]').forEach((el) => countObs.observe(el));

    const dash = $('#dashTable');
    let dashObs = null;
    if (dash) {
      dashObs = new IntersectionObserver(
        (entries, obs) => {
          entries.forEach((en) => {
            if (en.isIntersecting) {
              dash.classList.add('in');
              obs.disconnect();
            }
          });
        },
        { threshold: 0.25 },
      );
      dashObs.observe(dash);
    }

    const stage = $('#stage');
    const wrap = $('#stageWrap');
    const engine = $('#engine');
    const docs = stage ? $$('.doc', stage) : [];
    const links = stage ? $$('.link', stage) : [];
    const statusEl = $('#engStatus');
    const barEl = $('#engBar');
    const PULSE_COLORS = ['#4f46e5', '#2563eb', '#d97706', '#059669'];
    let stageVisible = true;
    let pulseIndex = 0;
    let activePulses = null;

    let stageObs = null;
    if (wrap) {
      stageObs = new IntersectionObserver(
        (entries) =>
          entries.forEach((en) => {
            stageVisible = en.isIntersecting;
          }),
        { threshold: 0.05 },
      );
      stageObs.observe(wrap);
    }

    function centerPx(el) {
      const s = stage.getBoundingClientRect();
      const r = el.getBoundingClientRect();
      return {
        x: r.left + r.width / 2 - s.left,
        y: r.top + r.height / 2 - s.top,
      };
    }

    function updateLinks() {
      if (!stage || !engine) return;
      const e = centerPx(engine);
      const s = stage.getBoundingClientRect();
      if (!s.width || !s.height) return;
      docs.forEach((doc, i) => {
        const p = centerPx(doc);
        const L = links[i];
        if (!L) return;
        L.setAttribute('x1', (p.x / s.width) * 100);
        L.setAttribute('y1', (p.y / s.height) * 100);
        L.setAttribute('x2', (e.x / s.width) * 100);
        L.setAttribute('y2', (e.y / s.height) * 100);
      });
    }

    function firePulse(i) {
      if (!stageVisible || !stage || !engine || !docs[i]) return;
      const from = centerPx(docs[i]);
      const to = centerPx(engine);
      const dot = document.createElement('span');
      dot.className = 'pulse';
      dot.style.background = PULSE_COLORS[i];
      stage.appendChild(dot);
      dot.animate(
        [
          { transform: `translate(${from.x}px,${from.y}px) scale(1)`, opacity: 1 },
          { transform: `translate(${to.x}px,${to.y}px) scale(.5)`, opacity: 0.9 },
        ],
        { duration: 800, easing: 'cubic-bezier(.45,0,.2,1)' },
      ).onfinish = () => dot.remove();
    }

    function setStatus(text, mode) {
      if (statusEl) statusEl.textContent = text;
      if (engine) {
        engine.classList.toggle('busy', mode === 'busy');
        engine.classList.toggle('done', mode === 'done');
      }
    }

    function resetStage() {
      if (!stage || !engine || !barEl) return;
      stage.classList.remove('p-upload', 'p-compare', 'p-match', 'p-result', 'p-reset');
      $$('.mline.found', stage).forEach((l) => l.classList.remove('found'));
      $$('.rrow', engine).forEach((r) => {
        r.classList.remove('show');
        const val = $('.rval', r);
        const bar = $('.rbar i', r);
        if (val) val.textContent = '0%';
        if (bar) bar.style.width = '0%';
      });
      setStatus('Ready', 'idle');
      barEl.style.width = '0%';
      updateLinks();
    }

    async function runCycle() {
      resetStage();
      await wait(600);
      if (cancelled) return;
      stage.classList.add('p-upload');
      docs.forEach((d, i) =>
        setTimeout(() => {
          if (cancelled) return;
          d.classList.add('pop');
          setTimeout(() => d.classList.remove('pop'), 600);
        }, i * 140),
      );
      setStatus('Extracting text…', 'busy');
      if (barEl) barEl.style.width = '18%';
      await wait(1200);
      if (cancelled) return;
      stage.classList.add('p-compare');
      setStatus('Comparing n-grams…', 'busy');
      if (barEl) barEl.style.width = '56%';
      activePulses = setInterval(() => {
        firePulse(pulseIndex % 4);
        pulseIndex++;
      }, 260);
      await wait(2000);
      clearInterval(activePulses);
      activePulses = null;
      if (cancelled) return;
      stage.classList.add('p-match');
      setStatus('Detecting matches…', 'busy');
      if (barEl) barEl.style.width = '82%';
      const matches = $$('.mline.match', stage);
      matches.forEach((l, i) =>
        setTimeout(() => {
          if (!cancelled) l.classList.add('found');
        }, 100 + i * 140),
      );
      await wait(matches.length * 140 + 600);
      if (cancelled) return;
      stage.classList.add('p-result');
      setStatus('Analysis complete', 'done');
      if (barEl) barEl.style.width = '100%';
      $$('.rrow', engine).forEach((row, i) =>
        setTimeout(() => {
          if (cancelled) return;
          row.classList.add('show');
          countUp($('.rval', row), +row.dataset.to, '%', 750);
          const bar = $('.rbar i', row);
          if (bar) bar.style.width = row.dataset.to + '%';
        }, 160 + i * 260),
      );
      await wait(3600);
      if (cancelled) return;
      stage.classList.add('p-reset');
      await wait(800);
    }

    if (stage && engine) {
      updateLinks();
      (async function loop() {
        while (!cancelled) {
          if (!stageVisible) {
            await wait(500);
            continue;
          }
          await runCycle();
        }
      })();
    }

    const teacherStage = $('#teacherStage');
    const teacherWrap = $('#teacherWrap');
    const refCountEl = $('#refCount');
    let teacherVisible = false;
    let teacherRunning = false;

    function updateTeacherLinks() {
      const refCard = $('#teacherRef');
      if (!refCard || !teacherStage) return;
      const stageRect = teacherStage.getBoundingClientRect();
      if (!stageRect.width || !stageRect.height) return;
      const refRect = refCard.getBoundingClientRect();
      const refCenter = {
        x: ((refRect.left + refRect.width / 2 - stageRect.left) / stageRect.width) * 100,
        y: ((refRect.top + refRect.height / 2 - stageRect.top) / stageRect.height) * 100,
      };
      const lines = $$('.t-line', teacherStage);
      const tDocs = $$('.t-doc', teacherStage);
      tDocs.forEach((doc, i) => {
        if (!lines[i]) return;
        const r = doc.getBoundingClientRect();
        const cx = ((r.left + r.width / 2 - stageRect.left) / stageRect.width) * 100;
        const cy = ((r.top + r.height - stageRect.top) / stageRect.height) * 100;
        lines[i].setAttribute('x1', cx);
        lines[i].setAttribute('y1', cy);
        lines[i].setAttribute('x2', refCenter.x);
        lines[i].setAttribute('y2', refCenter.y);
      });
    }

    async function runTeacherCycle() {
      while (!cancelled) {
        if (!teacherVisible || !teacherStage) {
          await wait(500);
          continue;
        }
        teacherStage.classList.remove('p-comparing', 'p-done');
        const tDocs = $$('.t-doc', teacherStage);
        tDocs.forEach((d) => {
          d.classList.remove('matched');
          d.style.setProperty('--match', '0%');
        });
        if (refCountEl) refCountEl.textContent = '0';
        await wait(1200);
        if (cancelled) return;
        updateTeacherLinks();
        teacherStage.classList.add('p-comparing');
        await wait(2400);
        if (cancelled) return;
        teacherStage.classList.add('p-done');
        let matchedCount = 0;
        tDocs.forEach((d, i) => {
          setTimeout(() => {
            if (cancelled) return;
            const match = d.dataset.match;
            d.style.setProperty('--match', match + '%');
            d.classList.add('matched');
            if (parseInt(match, 10) >= 70) matchedCount++;
            if (refCountEl) refCountEl.textContent = matchedCount + '/' + tDocs.length;
          }, i * 180);
        });
        await wait(4200);
      }
    }

    let teacherObs = null;
    if (teacherWrap) {
      setTimeout(updateTeacherLinks, 200);
      teacherObs = new IntersectionObserver(
        (entries) =>
          entries.forEach((en) => {
            teacherVisible = en.isIntersecting;
            if (en.isIntersecting && !teacherRunning) {
              teacherRunning = true;
              runTeacherCycle();
            }
          }),
        { threshold: 0.2 },
      );
      teacherObs.observe(teacherWrap);
    }

    const studentStage = $('#studentStage');
    const studentWrap = $('#studentWrap');
    const sScore = $('#sScore');
    let studentVisible = false;
    let studentRunning = false;

    async function runStudentCycle() {
      const scores = [73, 68, 81, 54, 47, 62];
      let scoreIdx = 0;
      while (!cancelled) {
        if (!studentVisible || !studentStage || !sScore) {
          await wait(500);
          continue;
        }
        studentStage.classList.remove('p-comparing', 'p-result');
        $$('.s-line', studentStage).forEach((l) => l.classList.remove('highlighted'));
        sScore.style.opacity = '0';
        sScore.style.transform = 'scale(.5)';
        await wait(1200);
        if (cancelled) return;
        studentStage.classList.add('p-comparing');
        await wait(2400);
        if (cancelled) return;
        const matchIndices = [1, 3, 4];
        const sDocA = $('#sDocA');
        const sDocB = $('#sDocB');
        const linesA = sDocA ? Array.from(sDocA.querySelectorAll('.s-line')) : [];
        const linesB = sDocB ? Array.from(sDocB.querySelectorAll('.s-line')) : [];
        matchIndices.forEach((idx, i) => {
          setTimeout(() => {
            if (cancelled) return;
            if (linesA[idx]) linesA[idx].classList.add('highlighted');
            if (linesB[idx]) linesB[idx].classList.add('highlighted');
          }, i * 280);
        });
        await wait(1200);
        if (cancelled) return;
        studentStage.classList.add('p-result');
        const score = scores[scoreIdx % scores.length];
        scoreIdx++;
        sScore.innerHTML = score + '<small>%</small>';
        sScore.style.opacity = '1';
        sScore.style.transform = 'scale(1)';
        await wait(3800);
      }
    }

    let studentObs = null;
    if (studentWrap) {
      studentObs = new IntersectionObserver(
        (entries) =>
          entries.forEach((en) => {
            studentVisible = en.isIntersecting;
            if (en.isIntersecting && !studentRunning) {
              studentRunning = true;
              runStudentCycle();
            }
          }),
        { threshold: 0.2 },
      );
      studentObs.observe(studentWrap);
    }

    const docPanel = $('#docPanel');
    const srcBtns = $$('.src-btn');
    const srcHandlers = srcBtns.map((btn) => {
      const handler = () => {
        if (!docPanel) return;
        const wasOn = btn.classList.contains('on');
        srcBtns.forEach((b) => b.classList.remove('on'));
        docPanel.classList.remove('f1', 'f2', 'f3');
        if (!wasOn) {
          btn.classList.add('on');
          docPanel.classList.add('f' + btn.dataset.src);
        }
      };
      btn.addEventListener('click', handler);
      return [btn, handler];
    });

    const onResize = () => {
      setTimeout(updateLinks, 150);
      setTimeout(updateTeacherLinks, 150);
    };
    window.addEventListener('resize', onResize);

    return () => {
      cancelled = true;
      if (activePulses) clearInterval(activePulses);
      spy.disconnect();
      revealObs.disconnect();
      countObs.disconnect();
      if (dashObs) dashObs.disconnect();
      if (stageObs) stageObs.disconnect();
      if (teacherObs) teacherObs.disconnect();
      if (studentObs) studentObs.disconnect();
      window.removeEventListener('resize', onResize);
      srcHandlers.forEach(([btn, handler]) => btn.removeEventListener('click', handler));
    };
  }, [onActiveSectionChange]);

  return (
    <div ref={rootRef}>
    <main>
      {/* HERO */}
      <section className="hero" id="home">
        <div className="hero-shape s1"></div>
        <div className="hero-shape s2"></div>
        <div className="container hero-grid">
          <div className="hero-copy">
            <span className="hero-eyebrow">
              <i className="pulse-dot"></i>
              AI-Powered Plagiarism Intelligence
            </span>
            <h1>
              Detect Similarity.<br />
              Evaluate <span className="accent">Smarter.</span><br />
              <span className="strike">Not Harder.</span>
            </h1>
            <p className="hero-desc">
              The <strong>most transparent plagiarism checker</strong> built for
              classrooms. Compare student submissions, match against teacher
              references, and see <strong>exactly what matched</strong> — backed
              by evidence, not black boxes.
            </p>
              <div className="hero-cta">
                          <a href="/analyze" id="checkAssignmentBtn" onClick={handleCheckAssignment}
                            className="btn btn-primary btn-lg">
                              Check an Assignment
                              <svg className="ic arrow">
                                  <use href="#i-arrow-r" />
                              </svg>
                          </a>

                    <a href="#how" className="btn btn-ghost btn-lg">
                        <svg className="icf">
                            <use href="#i-play" />
                        </svg>
                        See How It Works
                    </a>
                </div>
            <div className="hero-formats">
              <span>Works with</span>
              <span className="fmt">PDF</span><span className="fmt">DOCX</span>
              <span className="fmt">TXT</span><span className="fmt">PPTX</span>
            </div>
            <div className="hero-stats">
              <div className="hero-stat">
                <b>99.2%</b><span>Detection Accuracy</span>
              </div>
              <div className="hero-stat"><b>4+</b><span>File Formats</span></div>
              <div className="hero-stat">
                <b>&lt;30s</b><span>Average Scan</span>
              </div>
            </div>
          </div>

          {/* HERO STAGE */}
          <div className="hero-visual" style={{ position: "relative", top: "-170px" }}>
            <div className="stage-wrap" id="stageWrap">
              <div className="stage" id="stage">
                <svg className="links" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
                  <line className="link" vectorEffect="non-scaling-stroke" stroke="#8f97e0" />
                  <line className="link" vectorEffect="non-scaling-stroke" stroke="#2563eb" />
                  <line className="link" vectorEffect="non-scaling-stroke" stroke="#d97706" />
                  <line className="link" vectorEffect="non-scaling-stroke" stroke="#059669" />
                </svg>

                <div className="doc doc-a">
                  <div className="doc-inner">
                    <div className="doc-head">
                      <svg className="ic">
                        <use href="#i-file" />
                      </svg>
                      <span className="doc-name">Student A</span>
                      <span className="doc-fmt">PDF</span>
                    </div>
                    <div className="doc-body">
                      <i className="scan"></i>
                      <span className="mline" style={{ width: "88%" }}></span>
                      <span className="mline match m1" style={{ width: "70%" }}><i className="tag">1</i></span>
                      <span className="mline" style={{ width: "80%" }}></span>
                      <span className="mline match m2" style={{ width: "62%" }}><i className="tag">2</i></span>
                      <span className="mline match m3" style={{ width: "74%" }}><i className="tag">3</i></span>
                      <span className="mline" style={{ width: "90%" }}></span>
                      <span className="mline" style={{ width: "46%" }}></span>
                    </div>
                  </div>
                </div>

                <div className="doc doc-b">
                  <div className="doc-inner">
                    <div className="doc-head">
                      <svg className="ic">
                        <use href="#i-file" />
                      </svg>
                      <span className="doc-name">Student B</span>
                      <span className="doc-fmt">DOCX</span>
                    </div>
                    <div className="doc-body">
                      <i className="scan"></i>
                      <span className="mline" style={{ width: "86%" }}></span>
                      <span className="mline match m1" style={{ width: "68%" }}><i className="tag">1</i></span>
                      <span className="mline" style={{ width: "78%" }}></span>
                      <span className="mline match m1" style={{ width: "57%" }}><i className="tag">1</i></span>
                      <span className="mline" style={{ width: "84%" }}></span>
                      <span className="mline" style={{ width: "42%" }}></span>
                    </div>
                  </div>
                </div>

                <div className="doc doc-c">
                  <div className="doc-inner">
                    <div className="doc-head">
                      <svg className="ic">
                        <use href="#i-file" />
                      </svg>
                      <span className="doc-name">Student C</span>
                      <span className="doc-fmt">PPTX</span>
                    </div>
                    <div className="doc-body">
                      <i className="scan"></i>
                      <span className="mline" style={{ width: "90%" }}></span>
                      <span className="mline match m2" style={{ width: "72%" }}><i className="tag">2</i></span>
                      <span className="mline" style={{ width: "82%" }}></span>
                      <span className="mline" style={{ width: "60%" }}></span>
                      <span className="mline" style={{ width: "76%" }}></span>
                      <span className="mline" style={{ width: "48%" }}></span>
                    </div>
                  </div>
                </div>

                <div className="doc doc-ref">
                  <div className="doc-inner">
                    <div className="doc-head">
                      <svg className="ic">
                        <use href="#i-file" />
                      </svg>
                      <span className="doc-name">Teacher Ref</span>
                      <span className="doc-fmt">PDF</span>
                    </div>
                    <div className="doc-body">
                      <i className="scan"></i>
                      <span className="mline" style={{ width: "88%" }}></span>
                      <span className="mline match m3" style={{ width: "70%" }}><i className="tag">3</i></span>
                      <span className="mline" style={{ width: "80%" }}></span>
                      <span className="mline match m3" style={{ width: "60%" }}><i className="tag">3</i></span>
                      <span className="mline" style={{ width: "84%" }}></span>
                      <span className="mline" style={{ width: "54%" }}></span>
                    </div>
                  </div>
                </div>

                <div className="engine" id="engine">
                  <div className="engine-head">
                    <span className="engine-ic"><svg className="ic">
                        <use href="#i-scan" />
                      </svg></span>
                    <div>
                      <b>Similarity Engine</b>
                      <span className="engine-status"><i className="sdot"></i><span id="engStatus">Ready</span></span>
                    </div>
                  </div>
                  <div className="engine-progress"><i id="engBar"></i></div>
                  <div className="rlist">
                    <div className="rrow" data-to="78" style={{ '--c': "var(--s1)" }}>
                      <span className="rlab"><i className="rdot"></i>A ↔ B</span>
                      <b className="rval">0%</b>
                      <span className="rbar"><i></i></span>
                    </div>
                    <div className="rrow" data-to="43" style={{ '--c': "var(--s2)" }}>
                      <span className="rlab"><i className="rdot"></i>A ↔ C</span>
                      <b className="rval">0%</b>
                      <span className="rbar"><i></i></span>
                    </div>
                    <div className="rrow" data-to="86" style={{ '--c': "var(--s3)" }}>
                      <span className="rlab"><i className="rdot"></i>A ↔ Ref</span>
                      <b className="rval">0%</b>
                      <span className="rbar"><i></i></span>
                    </div>
                  </div>
                </div>
              </div>

              <div className="stage-legend">
                <span className="lg l1"><i>1</i>Student B</span>
                <span className="lg l2"><i>2</i>Student C</span>
                <span className="lg l3"><i>3</i>Teacher Ref</span>
                <span className="loopnote"><svg className="ic">
                    <use href="#i-refresh" />
                  </svg>Auto-looping
                  demo</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* TRUST STRIP */}
      <section className="trust">
        <div className="container trust-inner">
          <span className="trust-label">Trusted Approach</span>
          <span className="trust-item"><svg className="ic">
              <use href="#i-shield" />
            </svg>Evidence-backed
            scores</span>
          <span className="trust-item"><svg className="ic">
              <use href="#i-eye" />
            </svg>Transparent
            results</span>
          <span className="trust-item"><svg className="ic">
              <use href="#i-users" />
            </svg>Built for
            classrooms</span>
          <span className="trust-item"><svg className="ic">
              <use href="#i-sparkle" />
            </svg>No black boxes</span>
        </div>
      </section>

      {/* FEATURES */}
      <section className="section" id="features">
        <div className="container">
          <div className="sec-head reveal">
            <span className="overline">Features</span>
            <h2>Everything You Need to Analyze Assignments</h2>
            <p>
              From upload to evidence-backed similarity scores — AssignCheck
              covers the full review workflow.
            </p>
          </div>
          <div className="features-grid">
            <div className="fcard reveal">
              <div className="ftile">
                <svg className="ic">
                  <use href="#i-file" />
                </svg>
              </div>
              <h3>Multi-Format File Support</h3>
              <p>
                Upload PDF, DOCX, TXT and PPTX files — AssignCheck reads
                assignments in the formats your class already uses.
              </p>
            </div>
            <div className="fcard reveal" style={{ transitionDelay: "0.08s" }}>
              <div className="ftile">
                <svg className="ic">
                  <use href="#i-users" />
                </svg>
              </div>
              <h3>Student-to-Student Comparison</h3>
              <p>
                Identify overlapping content between submissions and see exactly
                which passages appear in more than one file.
              </p>
            </div>
            <div className="fcard reveal" style={{ transitionDelay: "0.16s" }}>
              <div className="ftile">
                <svg className="ic">
                  <use href="#i-book" />
                </svg>
              </div>
              <h3>Teacher Reference Matching</h3>
              <p>
                Compare submissions against teacher-provided reference answers
                with a dedicated Reference Match score.
              </p>
            </div>
            <div className="fcard reveal" style={{ transitionDelay: "0.24s" }}>
              <div className="ftile">
                <svg className="ic">
                  <use href="#i-percent" />
                </svg>
              </div>
              <h3>Similarity Scoring</h3>
              <p>
                Generate clear percentage-based similarity results that are easy
                to read, compare and explain.
              </p>
            </div>
            <div className="fcard reveal" style={{ transitionDelay: "0.32s" }}>
              <div className="ftile">
                <svg className="ic">
                  <use href="#i-pen" />
                </svg>
              </div>
              <h3>Match Highlighting</h3>
              <p>
                Show exactly which phrases or sentences match — highlighted
                right inside the original document text.
              </p>
            </div>
            <div className="fcard reveal" style={{ transitionDelay: "0.4s" }}>
              <div className="ftile">
                <svg className="ic">
                  <use href="#i-layers" />
                </svg>
              </div>
              <h3>Source-Based Results</h3>
              <p>
                Use numbered and color-coded sources to show where every match
                originates, at a glance.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* HOW IT WORKS */}
      <section className="section section-alt" id="how">
        <div className="container">
          <div className="sec-head reveal">
            <span className="overline">How It Works</span>
            <h2>Four Steps to a Clear Report</h2>
            <p>
              From a raw file to an evidence-backed similarity report —
              straightforward every time.
            </p>
          </div>
          <div className="steps">
            <div className="step reveal">
              <div className="num">1</div>
              <h4>
                <svg className="ic">
                  <use href="#i-upload" />
                </svg>Upload
              </h4>
              <p>
                Upload assignments or reference answers in PDF, DOCX, TXT or
                PPTX format.
              </p>
            </div>
            <div className="step reveal" style={{ transitionDelay: "0.1s" }}>
              <div className="num">2</div>
              <h4>
                <svg className="ic">
                  <use href="#i-type" />
                </svg>Extract
              </h4>
              <p>
                Extract and process text from every page and slide
                automatically.
              </p>
            </div>
            <div className="step reveal" style={{ transitionDelay: "0.2s" }}>
              <div className="num">3</div>
              <h4>
                <svg className="ic">
                  <use href="#i-repeat" />
                </svg>Compare
              </h4>
              <p>
                Compare text using n-grams and similarity techniques across all
                sources.
              </p>
            </div>
            <div className="step reveal" style={{ transitionDelay: "0.3s" }}>
              <div className="num">4</div>
              <h4>
                <svg className="ic">
                  <use href="#i-chart" />
                </svg>Analyze
              </h4>
              <p>
                View similarity scores, matching sections and their numbered
                sources.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* ALGORITHM PREVIEW */}
      <section className="section" id="algorithm">
        <div className="container algo-grid">
          <div className="algo-copy reveal">
            <span className="overline">Under the Hood</span>
            <h2>A Simple, Explainable Pipeline</h2>
            <p>
              AssignCheck breaks every submission into small, comparable pieces
              of text and measures how much they overlap. No black boxes — every
              score traces back to exact phrases.
            </p>
            <div className="concept">
              <h4>
                <svg className="ic">
                  <use href="#i-hash" />
                </svg>N-Grams
              </h4>
              <p>
                Text is split into overlapping word sequences — for example
                <code>energy from the sun</code> and
                <code>from the sun drives</code>. When two documents share many
                n-grams, they reuse the same phrases.
              </p>
            </div>
            <div className="concept">
              <h4>
                <svg className="ic">
                  <use href="#i-percent" />
                </svg>Jaccard
                Similarity
              </h4>
              <p>
                The shared n-grams between two documents, divided by their total
                unique n-grams. The result becomes a similarity score between 0%
                and 100%.
              </p>
            </div>
          </div>
          <div className="pipe-card reveal" style={{ transitionDelay: "0.12s" }}>
            <h5>Analysis Pipeline</h5>
            <div className="pipe">
              <div className="pnode">
                <span className="pcirc"><svg className="ic">
                    <use href="#i-file" />
                  </svg></span>
                <div><b>Assignment</b><span>PDF · DOCX · TXT · PPTX</span></div>
              </div>
              <div className="pnode">
                <span className="pcirc"><svg className="ic">
                    <use href="#i-type" />
                  </svg></span>
                <div>
                  <b>Text Extraction</b><span>Content pulled from every page and slide</span>
                </div>
              </div>
              <div className="pnode">
                <span className="pcirc"><svg className="ic">
                    <use href="#i-list" />
                  </svg></span>
                <div>
                  <b>Text Preprocessing</b><span>Normalised, cleaned and tokenised</span>
                </div>
              </div>
              <div className="pnode">
                <span className="pcirc"><svg className="ic">
                    <use href="#i-hash" />
                  </svg></span>
                <div><b>N-Grams</b><span>Overlapping word sequences</span></div>
              </div>
              <div className="pnode">
                <span className="pcirc"><svg className="ic">
                    <use href="#i-scan" />
                  </svg></span>
                <div>
                  <b>Similarity Analysis</b><span>Jaccard index across documents</span>
                </div>
              </div>
              <div className="pnode">
                <span className="pcirc"><svg className="ic">
                    <use href="#i-pen" />
                  </svg></span>
                <div>
                  <b>Matching Sections</b><span>Highlighted with numbered sources</span>
                </div>
              </div>
              <div className="pnode last">
                <span className="pcirc"><svg className="ic">
                    <use href="#i-percent" />
                  </svg></span>
                <div>
                  <b>Similarity Score</b><span>0–100% · evidence-backed</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* REPORT PREVIEW */}
      <section className="section section-alt" id="report">
        <div className="container">
          <div className="sec-head left reveal">
            <span className="overline">Report Preview</span>
            <h2>See Exactly What Matches</h2>
            <p>
              Every similarity score is backed by evidence — highlighted
              passages, numbered sources and match counts inside one clean,
              readable report.
            </p>
          </div>

          <div className="report reveal" id="reportCard">
            <div className="report-bar">
              <span className="dots"><i></i><i></i><i></i></span>
              <span className="rfile">student_a_environmental_science.pdf</span>
              <span className="rbadge">78% Similar</span>
            </div>
            <div className="report-body">
              <article className="doc-panel" id="docPanel">
                <h4>The Water Cycle</h4>
                <span className="doc-sub">Essay · Page 1 of 4 · Excerpt</span>
                <p>
                  The water cycle describes the continuous movement of water on,
                  above and below the surface of the Earth.
                  <span className="hl h1" data-tip="Matches Student Assignment B">Energy from the sun drives evaporation,
                    converting liquid
                    water into water vapour<sup>1</sup></span>
                  that rises slowly into the atmosphere.
                </p>
                <p>
                  <span className="hl h2" data-tip="Matches Student Assignment C">As water vapour rises it cools and
                    condenses around tiny
                    particles, gradually forming clouds<sup>2</sup></span>.
                  <span className="hl h3" data-tip="Matches Teacher Reference">Precipitation returns water to the surface as
                    rain, snow,
                    sleet or hail<sup>3</sup></span>, completing the main stages of the cycle.
                </p>
                <p>
                  <span className="hl h1" data-tip="Matches Student Assignment B">Runoff gathers in rivers, lakes and
                    oceans, where the cycle
                    quietly begins again<sup>1</sup></span>.
                  <span className="hl h3" data-tip="Matches Teacher Reference">In this way the planet maintains a natural
                    balance of water
                    between land, atmosphere and ocean<sup>3</sup></span>
                  — a process every ecosystem depends on.
                </p>
                <p className="doc-note">
                  Highlighted passages indicate similar content found in other
                  sources. Hover a highlight to identify its source, or select a
                  source on the right to isolate it.
                </p>
              </article>

              <aside className="report-side">
                <div className="panel">
                  <h5>Matched Sources</h5>
                  <p className="hint">Select a source to isolate its highlights.</p>
                  <button className="src-btn" data-src="1">
                    <i className="n">1</i>
                    <span className="s-name">Student Assignment B</span>
                    <span className="s-meta">3 sections</span>
                  </button>
                  <button className="src-btn" data-src="2">
                    <i className="n">2</i>
                    <span className="s-name">Student Assignment C</span>
                    <span className="s-meta">1 section</span>
                  </button>
                  <button className="src-btn" data-src="3">
                    <i className="n">3</i>
                    <span className="s-name">Teacher Reference</span>
                    <span className="s-meta">2 sections</span>
                  </button>
                </div>
                <div className="panel">
                  <h5>Analysis Summary</h5>
                  <div className="score-main">
                    <div className="score-num">
                      <b data-count="78" data-suffix="%">0%</b>
                      <span>Overall Similarity</span>
                    </div>
                    <div className="score-bar"><i style={{ '--w': "78%" }}></i></div>
                  </div>
                  <ul className="score-list">
                    <li>
                      <span>Matching Sections</span><b data-count="12" data-suffix="">0</b>
                    </li>
                    <li>
                      <span>Reference Match</span><b data-count="86" data-suffix="%">0%</b>
                    </li>
                    <li><span>Sources Compared</span><b>3</b></li>
                  </ul>
                  <p className="score-note">
                    Scores describe textual similarity. They support human
                    review — they don't prove misconduct on their own.
                  </p>
                </div>
              </aside>
            </div>
          </div>
        </div>
      </section>

      {/* TEACHERS SECTION */}
      <section className="section" id="teachers">
        <div className="container">
          <div className="sec-head reveal">
            <span className="overline">For Teachers</span>
            <h2>Every Student, Checked Against Your Answer</h2>
            <p>
              Upload your class submissions and your reference answer. Each
              student's paper is instantly compared against your model answer —
              so you see who understood the material and who may need a closer
              look.
            </p>
          </div>

          <div className="teacher-split reveal">
            <div className="teacher-stage-wrap" id="teacherWrap">
              <div className="teacher-stage" id="teacherStage">
                <div className="scan-line"></div>

                <svg className="t-connections" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
                  <line className="t-line good" vectorEffect="non-scaling-stroke" />
                  <line className="t-line good" vectorEffect="non-scaling-stroke" />
                  <line className="t-line warn" vectorEffect="non-scaling-stroke" />
                  <line className="t-line warn" vectorEffect="non-scaling-stroke" />
                  <line className="t-line good" vectorEffect="non-scaling-stroke" />
                  <line className="t-line warn" vectorEffect="non-scaling-stroke" />
                </svg>

                <div className="t-grid">
                  <div className="t-doc good" data-match="91">
                    <div className="t-badge"><i className="b-dot"></i>91%</div>
                    <div className="t-doc-head">
                      <div className="t-icon">
                        <svg className="ic">
                          <use href="#i-file" />
                        </svg>
                      </div>
                      <span className="t-name">Student A · PDF</span>
                    </div>
                    <div className="t-lines">
                      <div className="t-line"></div>
                      <div className="t-line"></div>
                      <div className="t-line"></div>
                      <div className="t-line"></div>
                    </div>
                    <div className="t-bar"><i></i></div>
                  </div>
                  <div className="t-doc good" data-match="88">
                    <div className="t-badge"><i className="b-dot"></i>88%</div>
                    <div className="t-doc-head">
                      <div className="t-icon">
                        <svg className="ic">
                          <use href="#i-file" />
                        </svg>
                      </div>
                      <span className="t-name">Student B · DOCX</span>
                    </div>
                    <div className="t-lines">
                      <div className="t-line"></div>
                      <div className="t-line"></div>
                      <div className="t-line"></div>
                      <div className="t-line"></div>
                    </div>
                    <div className="t-bar"><i></i></div>
                  </div>
                  <div className="t-doc warn" data-match="42">
                    <div className="t-badge"><i className="b-dot"></i>42%</div>
                    <div className="t-doc-head">
                      <div className="t-icon">
                        <svg className="ic">
                          <use href="#i-file" />
                        </svg>
                      </div>
                      <span className="t-name">Student C · PPTX</span>
                    </div>
                    <div className="t-lines">
                      <div className="t-line"></div>
                      <div className="t-line"></div>
                      <div className="t-line"></div>
                      <div className="t-line"></div>
                    </div>
                    <div className="t-bar"><i></i></div>
                  </div>
                  <div className="t-doc warn" data-match="38">
                    <div className="t-badge"><i className="b-dot"></i>38%</div>
                    <div className="t-doc-head">
                      <div className="t-icon">
                        <svg className="ic">
                          <use href="#i-file" />
                        </svg>
                      </div>
                      <span className="t-name">Student D · PDF</span>
                    </div>
                    <div className="t-lines">
                      <div className="t-line"></div>
                      <div className="t-line"></div>
                      <div className="t-line"></div>
                      <div className="t-line"></div>
                    </div>
                    <div className="t-bar"><i></i></div>
                  </div>
                  <div className="t-doc good" data-match="85">
                    <div className="t-badge"><i className="b-dot"></i>85%</div>
                    <div className="t-doc-head">
                      <div className="t-icon">
                        <svg className="ic">
                          <use href="#i-file" />
                        </svg>
                      </div>
                      <span className="t-name">Student E · DOCX</span>
                    </div>
                    <div className="t-lines">
                      <div className="t-line"></div>
                      <div className="t-line"></div>
                      <div className="t-line"></div>
                      <div className="t-line"></div>
                    </div>
                    <div className="t-bar"><i></i></div>
                  </div>
                  <div className="t-doc warn" data-match="51">
                    <div className="t-badge"><i className="b-dot"></i>51%</div>
                    <div className="t-doc-head">
                      <div className="t-icon">
                        <svg className="ic">
                          <use href="#i-file" />
                        </svg>
                      </div>
                      <span className="t-name">Student F · TXT</span>
                    </div>
                    <div className="t-lines">
                      <div className="t-line"></div>
                      <div className="t-line"></div>
                      <div className="t-line"></div>
                      <div className="t-line"></div>
                    </div>
                    <div className="t-bar"><i></i></div>
                  </div>
                </div>

                <div className="teacher-ref-card" id="teacherRef">
                  <div className="ref-icon">
                    <svg className="ic">
                      <use href="#i-book" />
                    </svg>
                  </div>
                  <div className="ref-text">
                    <b>Teacher's Answer Key</b>
                    <span>Reference · PDF · 24 students matched</span>
                  </div>
                  <div className="ref-count">
                    <b id="refCount">0</b>
                    <span>MATCHED</span>
                  </div>
                </div>
              </div>
              <div className="teacher-legend">
                <span><i className="lg-good"></i>Good match with reference</span>
                <span><i className="lg-warn"></i>Low match — review needed</span>
              </div>
            </div>

            <div className="teacher-info">
              <h3 className="subheading">
                Your answer key, <em>instantly checked</em> against every
                student.
              </h3>
              <p>
                Drop an entire class folder and your reference answer.
                AssignCheck compares
                <strong>each student's submission against your model answer</strong>
                — flagging papers that match closely and highlighting those that
                miss key concepts.
              </p>
              <div className="teacher-features">
                <div className="teacher-feat">
                  <span className="tf-icon"><svg className="ic">
                      <use href="#i-folder" />
                    </svg></span>
                  <div className="tf-text">
                    <span>Bulk upload</span>
                    <span>Drop an entire class folder at once</span>
                  </div>
                </div>
                <div className="teacher-feat">
                  <span className="tf-icon"><svg className="ic">
                      <use href="#i-target" />
                    </svg></span>
                  <div className="tf-text">
                    <span>Every paper vs. your answer</span>
                    <span>See how each student performed</span>
                  </div>
                </div>
                <div className="teacher-feat">
                  <span className="tf-icon"><svg className="ic">
                      <use href="#i-trending" />
                    </svg></span>
                  <div className="tf-text">
                    <span>Auto-flag low matches</span>
                    <span>Focus review where it matters most</span>
                  </div>
                </div>
                <div className="teacher-feat">
                  <span className="tf-icon"><svg className="ic">
                      <use href="#i-check" />
                    </svg></span>
                  <div className="tf-text">
                    <span>Reference Match score</span>
                    <span>Clear % match to your model answer</span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Dashboard Table */}
          <div className="dash reveal" id="dashTable">
            <div className="dash-head">
              <div>
                <h4>Environmental Science — Week 6 Essay</h4>
                <span className="sub">24 submissions · compared against your reference answer</span>
              </div>
              <span className="dash-chip"><i></i>Class View</span>
            </div>
            <div className="tbl-scroll">
              <table className="tbl">
                <thead>
                  <tr>
                    <th>Student</th>
                    <th>Reference Match</th>
                    <th>Class Similarity</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td>
                      <span className="student-cell"><span className="avatar av1">SA</span>Student A</span>
                    </td>
                    <td>
                      <div className="cellbar">
                        <b>91%</b><span className="bar"><i style={{ '--w': "91%" }}></i></span>
                      </div>
                    </td>
                    <td>
                      <div className="cellbar">
                        <b>34%</b><span className="bar"><i style={{ '--w': "34%" }}></i></span>
                      </div>
                    </td>
                    <td>
                      <span className="badge-st normal"><svg className="ic">
                          <use href="#i-check" />
                        </svg>Strong</span>
                    </td>
                  </tr>
                  <tr>
                    <td>
                      <span className="student-cell"><span className="avatar av2">SB</span>Student B</span>
                    </td>
                    <td>
                      <div className="cellbar">
                        <b>79%</b><span className="bar"><i style={{ '--w': "79%" }}></i></span>
                      </div>
                    </td>
                    <td>
                      <div className="cellbar">
                        <b>82%</b><span className="bar"><i className="warn" style={{ '--w': "82%" }}></i></span>
                      </div>
                    </td>
                    <td>
                      <span className="badge-st review"><svg className="ic">
                          <use href="#i-alert" />
                        </svg>Review</span>
                    </td>
                  </tr>
                  <tr>
                    <td>
                      <span className="student-cell"><span className="avatar av3">SC</span>Student C</span>
                    </td>
                    <td>
                      <div className="cellbar">
                        <b>42%</b><span className="bar"><i className="warn" style={{ '--w': "42%" }}></i></span>
                      </div>
                    </td>
                    <td>
                      <div className="cellbar">
                        <b>22%</b><span className="bar"><i style={{ '--w': "22%" }}></i></span>
                      </div>
                    </td>
                    <td>
                      <span className="badge-st review"><svg className="ic">
                          <use href="#i-alert" />
                        </svg>Review</span>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
            <p className="dash-note">
              <svg className="ic">
                <use href="#i-info" />
              </svg>"Review" means a
              submission shows low reference match or high similarity with
              classmates — it deserves a closer look, not an automatic verdict.
              Teachers make the final call.
            </p>
          </div>
        </div>
      </section>

      {/* STUDENTS SECTION */}
      <section className="section section-tint" id="students">
        <div className="container">
          <div className="sec-head reveal">
            <span className="overline">For Students</span>
            <h2>Check Your Work Before You Submit</h2>
            <p>
              Compare your assignment against a classmate's paper or any other
              source. Fix accidental overlaps before the deadline — not after.
            </p>
          </div>

          <div className="student-split reveal">
            <div className="student-info">
              <h3 className="subheading">Two papers. <em>One comparison.</em></h3>
              <p>
                Upload your assignment and a second paper to compare against.
                AssignCheck shows you
                <strong>exactly which sentences overlap</strong> and how much
                text is shared — so you know what to rewrite in your own words.
              </p>

              <div className="student-flow">
                <div className="fstep"><i>1</i><span>Upload Yours</span></div>
                <div className="fstep"><i>2</i><span>Upload Other</span></div>
                <div className="fstep"><i>3</i><span>Compare</span></div>
                <div className="fstep"><i>4</i><span>Rewrite Overlaps</span></div>
              </div>

              <a href="#demo" className="btn btn-primary btn-lg" onClick={handleDemoClick}>Try Assignment Analysis
                <svg className="ic arrow">
                  <use href="#i-arrow-r" />
                </svg></a>

              <div className="student-warning">
                <svg className="ic">
                  <use href="#i-alert" />
                </svg>
                <span>High similarity? It's usually easy to fix — rewrite matching
                  sentences in your own voice.</span>
              </div>
            </div>

            <div className="student-stage-wrap" id="studentWrap">
              <div className="student-stage" id="studentStage">
                <svg className="s-connection" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
                  <line vectorEffect="non-scaling-stroke" x1="42" y1="40" x2="48" y2="48" />
                  <line vectorEffect="non-scaling-stroke" x1="58" y1="40" x2="52" y2="48" />
                </svg>

                <div className="s-doc s-doc-a" id="sDocA">
                  <div className="s-doc-head">
                    <div className="s-avatar">SA</div>
                    <span className="s-name">Your Assignment</span>
                    <span className="s-fmt">PDF</span>
                  </div>
                  <div className="s-lines">
                    <div className="s-line" style={{ width: "88%" }}></div>
                    <div className="s-line" style={{ width: "72%" }}></div>
                    <div className="s-line" style={{ width: "90%" }}></div>
                    <div className="s-line" style={{ width: "65%" }}></div>
                    <div className="s-line" style={{ width: "78%" }}></div>
                    <div className="s-line" style={{ width: "55%" }}></div>
                  </div>
                </div>

                <div className="s-compare-engine" id="sEngine">
                  <div className="sce-icon">
                    <svg className="ic">
                      <use href="#i-scan" />
                    </svg>
                  </div>
                  <b>Comparing</b>
                  <div className="sce-label">Shared text</div>
                  <div className="sce-score" id="sScore">73<small>%</small></div>
                </div>

                <div className="s-doc s-doc-b" id="sDocB">
                  <div className="s-doc-head">
                    <div className="s-avatar">SB</div>
                    <span className="s-name">Classmate's Paper</span>
                    <span className="s-fmt">DOCX</span>
                  </div>
                  <div className="s-lines">
                    <div className="s-line" style={{ width: "82%" }}></div>
                    <div className="s-line" style={{ width: "68%" }}></div>
                    <div className="s-line" style={{ width: "88%" }}></div>
                    <div className="s-line" style={{ width: "72%" }}></div>
                    <div className="s-line" style={{ width: "60%" }}></div>
                    <div className="s-line" style={{ width: "76%" }}></div>
                  </div>
                </div>
              </div>
              <div className="student-legend">
                <span><i></i>Shared lines between both papers</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ABOUT */}
      <section className="section" id="about">
        <div className="container">
          <div className="sec-head reveal">
            <span className="overline">About AssignCheck</span>
            <h2>Built to Support Fair, Transparent Review</h2>
            <p>
              AssignCheck is a similarity and reference evaluation system for
              classrooms. It shows where submissions overlap and what every
              score is based on — so students improve and teachers review
              faster.
            </p>
          </div>
          <div className="about-grid">
            <div className="acard reveal">
              <div className="ftile" style={{ background: "var(--primary-soft)", color: "var(--primary)" }}>
                <svg className="ic" style={{ width: "24px", height: "24px" }}>
                  <use href="#i-shield" />
                </svg>
              </div>
              <h3>Human Judgment First</h3>
              <p>
                AssignCheck surfaces similarity — it never labels a student.
                Every result is evidence for a person to review and interpret in
                context.
              </p>
            </div>
            <div className="acard reveal" style={{ transitionDelay: "0.1s" }}>
              <div className="ftile" style={{ background: "var(--accent-soft)", color: "var(--accent)" }}>
                <svg className="ic" style={{ width: "24px", height: "24px" }}>
                  <use href="#i-eye" />
                </svg>
              </div>
              <h3>Transparent by Design</h3>
              <p>
                Each score traces back to highlighted passages, n-gram overlaps
                and named sources. Nothing is hidden behind a single number.
              </p>
            </div>
            <div className="acard reveal" style={{ transitionDelay: "0.2s" }}>
              <div className="ftile" style={{ background: "#e8efff", color: "var(--s1)" }}>
                <svg className="ic" style={{ width: "24px", height: "24px" }}>
                  <use href="#i-book" />
                </svg>
              </div>
              <h3>Built for Classrooms</h3>
              <p>
                Designed around real submission workflows — for students
                checking their drafts and teachers reviewing a whole class at
                once.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* FINAL CTA */}
      <section className="section" style={{ paddingBottom: "100px" }}>
        <div className="container">
          <div className="cta-card reveal">
            <span className="cta-eyebrow">Get Started with AssignCheck</span>
            <h2>Make Assignment Evaluation Clearer and Smarter.</h2>
            <p>
              Compare submissions, identify matching content, and understand
              every similarity score — backed by transparent, explainable
              technology.
            </p>
            <div className="cta-btns">
              <a href="#demo" className="btn btn-white btn-lg" onClick={handleDemoClick}>Get Started
                <svg className="ic arrow">
                  <use href="#i-arrow-r" />
                </svg></a>
              <a href="#features" className="btn btn-ghost-light btn-lg">Explore Features</a>
            </div>
          </div>
        </div>
      </section>
    </main>

    {/* FOOTER */}
    <footer className="footer">
      <div className="container foot-grid">
        <div className="foot-brand">
          <a href="#home" className="brand">
            <svg viewBox="0 0 40 40" aria-hidden="true">
              <rect x="2" y="2" width="36" height="36" rx="11" fill="#4f46e5" />
              <path d="M14.5 9.5h7l6 6v13a1.6 1.6 0 0 1-1.6 1.6H14.5a1.6 1.6 0 0 1-1.6-1.6V11.1a1.6 1.6 0 0 1 1.6-1.6z"
                fill="#fff" />
              <path d="M16.6 22.6l2.9 2.9 5.6-6" stroke="#4f46e5" strokeWidth="2.6" fill="none" strokeLinecap="round"
                strokeLinejoin="round" />
            </svg>
            AssignCheck
          </a>
          <p>
            Assignment Similarity and Reference Evaluation System. Upload,
            compare and understand every submission — with evidence behind every
            score.
          </p>
          <div className="foot-fmts">
            <span>PDF</span><span>DOCX</span><span>TXT</span><span>PPTX</span>
          </div>
        </div>
        <div className="foot-col">
          <h6>Product</h6>
          <a href="#home">Home</a>
          <a href="#features">Features</a>
          <a href="#how">How It Works</a>
          <a href="#report">Reports</a>
        </div>
        <div className="foot-col">
          <h6>Company</h6>
          <a href="#about">About</a>
          <a href="#teachers">For Teachers</a>
          <a href="#students">For Students</a>
        </div>
        <div className="foot-col">
          <h6>Account</h6>
          <a href="#login" onClick={(e) => { e.preventDefault(); onOpenAuth("login"); }}>Login</a>
          <a href="#signup" onClick={(e) => { e.preventDefault(); onOpenAuth("signup"); }}>Sign Up</a>
          <a href="#demo" onClick={handleDemoClick}>Dashboard</a>
        </div>
      </div>
      <div className="foot-bottom">
        <span>© 2026 AssignCheck. All rights reserved.</span>
        <span>Similarity analysis supports human review — it never replaces
          it.</span>
      </div>
    </footer>

      <div className={`toast${toastMsg ? ' show' : ''}`} id="toast" role="status">
        <svg className="ic">
          <use href="#i-info" />
        </svg>
        <span id="toastMsg">{toastMsg}</span>
      </div>
    </div>
  );
}


