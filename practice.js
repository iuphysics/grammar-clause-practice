const byId = id => document.getElementById(id);
const prompt = byId("prompt");
const choiceButtons = [...document.querySelectorAll("[data-choice]")];
const questions = [
  ...labels.map(([sentence, answer]) => ({sentence, answer})),
  ...highlights.map(sentence => {
    const start = sentence.indexOf("[");
    const end = sentence.indexOf("]");
    const words = [...sentence.replace(/[\[\]]/g, "").matchAll(/\S+/g)];
    return {
      words,
      answer: words.flatMap((word, i) => word.index >= start && word.index < end - 1 ? [i] : []),
      phrase: sentence.slice(start + 1, end)
    };
  })
];

let index = 0;
let solved = new Set();
try {
  const saved = JSON.parse(localStorage.getItem("clause-practice-v1"));
  solved = new Set(saved?.solved ?? []);
  if (Number.isInteger(saved?.index) && questions[saved.index]) index = saved.index;
} catch {}

let selected = new Set();
let choice = "";
let drag = null;
let dragged = false;

function save() {
  try {
    localStorage.setItem("clause-practice-v1", JSON.stringify({index, solved: [...solved]}));
  } catch {}
}

function update() {
  for (const button of prompt.querySelectorAll("button")) {
    button.setAttribute("aria-pressed", selected.has(Number(button.dataset.word)) || false);
  }
  for (const button of choiceButtons) {
    button.setAttribute("aria-pressed", button.dataset.choice === choice);
  }
  byId("check").disabled = !choice && !selected.size;
  byId("progress").textContent = `${solved.size} of 50 answered correctly`;
}

function show(newIndex, focus = true) {
  index = newIndex;
  choice = "";
  selected.clear();
  const question = questions[index];
  const highlight = Boolean(question.words);
  byId("position").textContent = `Question ${index + 1} of 50`;
  byId("instruction").textContent = highlight
    ? "Highlight the whole dependent clause. Drag across the words or tap them one at a time."
    : "Do these words form an independent or dependent clause?";
  byId("part1").setAttribute("aria-pressed", !highlight);
  byId("part2").setAttribute("aria-pressed", highlight);
  byId("choices").hidden = highlight;
  for (const button of choiceButtons) button.hidden = highlight;
  byId("clear").hidden = !highlight;
  byId("previous").disabled = index === 0;
  byId("next").textContent = index === 49 ? "Review results" : "Next";
  byId("feedback").textContent = solved.has(index) ? "Already answered correctly." : "";
  prompt.replaceChildren();
  if (highlight) {
    question.words.forEach(([token], i) => {
      const button = document.createElement("button");
      button.type = "button";
      button.dataset.word = i;
      button.textContent = token.replace(/[,.!?]$/, "");
      prompt.append(button, token.slice(button.textContent.length) + (i < question.words.length - 1 ? " " : ""));
    });
  } else {
    prompt.textContent = question.sentence;
  }
  save();
  update();
  if (focus) byId("position").focus();
}

function changed() {
  byId("feedback").textContent = "";
  update();
}

for (const button of choiceButtons) button.onclick = () => {
  choice = button.dataset.choice;
  changed();
};

prompt.addEventListener("click", event => {
  const word = event.target.closest("[data-word]");
  if (!word || (dragged && event.detail)) return;
  const i = Number(word.dataset.word);
  if (selected.has(i)) selected.delete(i);
  else selected.add(i);
  changed();
});

prompt.addEventListener("pointerdown", event => {
  dragged = false;
  const word = event.target.closest("[data-word]");
  if (!word || event.pointerType !== "mouse" || event.button !== 0) return;
  drag = Number(word.dataset.word);
});

window.addEventListener("pointermove", event => {
  if (drag === null) return;
  const word = document.elementFromPoint(event.clientX, event.clientY)?.closest("[data-word]");
  if (!word) return;
  const end = Number(word.dataset.word);
  if (end === drag && !dragged) return;
  dragged = true;
  selected.clear();
  for (let i = Math.min(drag, end); i <= Math.max(drag, end); i++) selected.add(i);
  changed();
});
window.addEventListener("pointerup", () => { drag = null; });
window.addEventListener("pointercancel", () => { drag = null; });

byId("clear").onclick = () => { selected.clear(); changed(); };
byId("part1").onclick = () => show(0);
byId("part2").onclick = () => show(labels.length);
byId("previous").onclick = () => show(index - 1);
byId("next").onclick = () => {
  if (index < questions.length - 1) show(index + 1);
  else {
    const remaining = questions.findIndex((_, i) => !solved.has(i));
    if (remaining >= 0) {
      show(remaining);
      byId("feedback").textContent = "Here’s the first question you still need to get right.";
    } else byId("feedback").textContent = "Practice complete. You got all 50 correct!";
  }
};
byId("check").onclick = () => {
  const {answer, phrase} = questions[index];
  const correct = phrase
    ? selected.size === answer.length && answer.every(i => selected.has(i))
    : choice === answer;

  if (correct) {
    solved.add(index);
    save();
  }
  const feedback = correct
    ? phrase ? `Correct. You highlighted “${phrase}.”` : "Correct."
    : phrase ? "Try again. Include the opening word and check where the dependent clause ends."
      : "Try again. Can these words stand alone as a complete sentence?";
  byId("feedback").textContent = feedback;
  update();
};

show(index, false);
