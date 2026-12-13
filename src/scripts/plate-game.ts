export interface Province {
  code: string;
  name: string;
}

type Mode = "plate" | "city";

interface Question {
  correct: Province;
  choices: Province[];
}

interface Run {
  questions: Question[];
  index: number;
  answers: string[];
  score: number;
}

const turnCount = 10;
const storagePrefix = "81-hikaye:plate-game:v1:";

function shuffle<T>(items: readonly T[]): T[] {
  const result = [...items];
  for (let index = result.length - 1; index > 0; index--) {
    const other = Math.floor(Math.random() * (index + 1));
    [result[index], result[other]] = [result[other], result[index]];
  }
  return result;
}

function newRun(provinces: readonly Province[]): Run {
  const questions = shuffle(provinces).slice(0, turnCount).map(correct => {
    const wrongChoices = shuffle(provinces.filter(province => province.code !== correct.code)).slice(0, 3);
    return { correct, choices: shuffle([correct, ...wrongChoices]) };
  });
  return { questions, index: 0, answers: [], score: 0 };
}

function readBest(mode: Mode): number {
  try {
    const score = Number(localStorage.getItem(storagePrefix + mode));
    if (Number.isInteger(score) && score >= 0 && score <= turnCount) return score;
  } catch {
    // The game can still run when storage is disabled.
  }
  return 0;
}

class AtlasPlateGame extends HTMLElement {
  private lifecycle?: AbortController;

  connectedCallback() {
    if (this.lifecycle) return;

    const query = <T extends HTMLElement = HTMLElement>(selector: string) => this.querySelector<T>(selector)!;
    const all = <T extends HTMLElement = HTMLElement>(selector: string) => [...this.querySelectorAll<T>(selector)];
    const unavailable = query("[data-unavailable]");
    const provinces: Province[] = JSON.parse(this.dataset.provinces ?? "[]");
    if (new Set(provinces.map(province => province.code)).size !== 81 || provinces.length !== 81) {
      unavailable.textContent = "İl verileri yüklenemedi.";
      return;
    }

    const lifecycle = new AbortController();
    this.lifecycle = lifecycle;
    const { signal } = lifecycle;
    const modeButtons = all<HTMLButtonElement>("[data-mode]");
    const optionButtons = all<HTMLButtonElement>("[data-option]");
    const optionTexts = all("[data-option-text]");
    const optionMarks = all("[data-option-mark]");
    const optionDetails = all("[data-option-detail]");
    const steps = all("[data-step]");
    const questionHeading = query("[data-question]");
    const next = query<HTMLButtonElement>("[data-next]");
    const feedback = query("[data-feedback]");
    const results = query("[data-result]");
    const runs: Record<Mode, Run> = { plate: newRun(provinces), city: newRun(provinces) };
    const best: Record<Mode, number> = { plate: readBest("plate"), city: readBest("city") };
    let mode: Mode = "plate";

    function render() {
      const run = runs[mode];
      const question = run.questions[run.index];
      const selected = run.answers[run.index];
      const byPlate = mode === "plate";

      for (const button of modeButtons) {
        button.setAttribute("aria-pressed", String(button.dataset.mode === mode));
      }
      query("[data-score]").textContent = String(run.score);
      query("[data-best]").textContent = `${best[mode]} / ${turnCount}`;
      query("[data-round]").textContent = question ? `Soru ${run.index + 1} / ${turnCount}` : "10 soru tamamlandı";
      for (const [index, step] of steps.entries()) {
        const answer = run.answers[index];
        step.dataset.state = answer ? (answer === run.questions[index].correct.code ? "correct" : "wrong")
          : index === run.index ? "current" : "";
      }
      query("[data-arena]").hidden = !question;
      results.hidden = Boolean(question);

      if (!question) {
        query("[data-final-score]").textContent = String(run.score);
        query("[data-result-detail]").textContent = `${run.score} doğru, ${turnCount - run.score} yanlış`;
        return;
      }

      query("[data-plate]").hidden = !byPlate;
      query("[data-city]").hidden = byPlate;
      query("[data-code]").textContent = question.correct.code;
      query("[data-city]").textContent = question.correct.name;
      query("[data-stage-label]").textContent = byPlate ? "İl plaka kodu" : "İl adı";
      query("[data-question-text]").textContent = byPlate ? "Bu plaka hangi ilin?" : "Bu ilin plakası kaç?";
      query("[data-question-value]").textContent = byPlate ? `Plaka kodu ${question.correct.code}.` : `İl ${question.correct.name}.`;

      for (const [index, choice] of question.choices.entries()) {
        const button = optionButtons[index];
        const correct = choice.code === question.correct.code;
        const state = !selected ? "" : correct ? "correct" : selected === choice.code ? "wrong" : "";
        optionTexts[index].textContent = byPlate ? choice.name : choice.code;
        optionMarks[index].textContent = state === "correct" ? "✓" : state === "wrong" ? "×" : "";
        optionDetails[index].textContent = state === "correct" ? "Doğru cevap" : state === "wrong" ? "Seçtiğin yanlış cevap" : "";
        button.disabled = Boolean(selected);
        button.dataset.state = state;
      }

      if (selected) {
        const prefix = selected === question.correct.code ? "Doğru!" : "Doğru cevap";
        feedback.textContent = `${prefix} ${question.correct.name} · ${question.correct.code}`;
      } else {
        feedback.textContent = "";
      }
      next.hidden = !selected;
      next.textContent = run.index === turnCount - 1 ? "Sonucu gör →" : "Sonraki soru →";
    }

    function pick(choiceIndex: number) {
      const run = runs[mode];
      const question = run.questions[run.index];
      if (!question || run.answers[run.index]) return;

      const choice = question.choices[choiceIndex];
      run.answers.push(choice.code);
      if (choice.code === question.correct.code) run.score++;
      if (run.answers.length === turnCount && run.score > best[mode]) {
        best[mode] = run.score;
        try {
          localStorage.setItem(storagePrefix + mode, String(run.score));
        } catch {
          // Keep the record for the current page when storage is disabled.
        }
      }
      render();
      next.focus();
    }

    for (const button of modeButtons) {
      button.addEventListener("click", () => {
        mode = button.dataset.mode === "city" ? "city" : "plate";
        render();
      }, { signal });
    }
    for (const [index, button] of optionButtons.entries()) {
      button.addEventListener("click", () => pick(index), { signal });
    }
    query("[data-options]").addEventListener("keydown", event => {
      if (event.altKey || event.ctrlKey || event.metaKey || event.repeat || event.isComposing) return;
      const key = event.key.toLowerCase();
      if (!/^[a-d]$/.test(key)) return;
      event.preventDefault();
      pick(key.charCodeAt(0) - 97);
    }, { signal });
    next.addEventListener("click", () => {
      const run = runs[mode];
      if (!run.answers[run.index]) return;
      run.index++;
      render();
      const target = results.hidden ? questionHeading : query("#plate-result-heading");
      target.focus();
    }, { signal });
    query("[data-restart]").addEventListener("click", () => {
      runs[mode] = newRun(provinces);
      render();
      questionHeading.focus();
    }, { signal });

    render();
    unavailable.hidden = true;
    query("[data-game-content]").hidden = false;
  }

  disconnectedCallback() {
    this.lifecycle?.abort();
    this.lifecycle = undefined;
  }
}

if (!customElements.get("atlas-plate-game")) customElements.define("atlas-plate-game", AtlasPlateGame);

