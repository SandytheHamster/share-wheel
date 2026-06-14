const colors = ["#d9823b", "#5c8f63", "#e4bd4b", "#477f9f", "#b76f47", "#7f9b59", "#d0a94f", "#5b8ea7", "#c46c75", "#71835b", "#c38f45", "#6982a0"];
const spinDurationMs = 200;

const state = {
  segmentCount: 4,
  names: [],
  questions: [],
  answers: [],
  wheelRotation: {
    wheel: 0,
    eventWheel: 0
  },
  spinning: {
    wheel: false,
    eventWheel: false
  },
  spinStartedAt: {
    wheel: 0,
    eventWheel: 0
  }
};

const views = document.querySelectorAll(".view");
const tabs = document.querySelectorAll(".tab");
const wheel = document.querySelector("#wheel");
const eventWheel = document.querySelector("#eventWheel");
const peopleCount = document.querySelector("#peopleCount");
const nameInput = document.querySelector("#nameInput");
const questionList = document.querySelector("#questionList");
const answerEmpty = document.querySelector("#answerEmpty");
const answerForm = document.querySelector("#answerForm");
const submitAnswersButton = document.querySelector("#submitAnswersButton");
const answerDisplay = document.querySelector("#answerDisplay");
const eventPromptList = document.querySelector("#eventPromptList");
const confirmModal = document.querySelector("#confirmModal");
const confirmMessage = document.querySelector("#confirmMessage");
const confirmYes = document.querySelector("#confirmYes");
const confirmNo = document.querySelector("#confirmNo");
let confirmCallback = null;
let shouldReplacePeopleCount = false;

function askConfirm(message, callback) {
  confirmMessage.textContent = message;
  confirmCallback = callback;
  confirmModal.classList.remove("hidden");
}

function closeConfirm(result) {
  confirmModal.classList.add("hidden");
  if (confirmCallback) confirmCallback(result);
  confirmCallback = null;
}

function showView(viewId) {
  views.forEach((view) => view.classList.toggle("active", view.id === viewId));
  tabs.forEach((tab) => tab.classList.toggle("active", tab.dataset.view === viewId));

  if (viewId === "homeView") {
    tabs.forEach((tab) => tab.classList.remove("active"));
  }

  if (viewId === "answerView") {
    renderAnswerForm();
  }

  if (viewId === "eventView") {
    renderEventPage();
  }
}

function renderWheel(target) {
  const segmentCount = state.segmentCount || 4;
  const step = 360 / segmentCount;
  const face = target.querySelector(".wheel-face");
  const gradient = Array.from({ length: segmentCount })
    .map((_, index) => `${colors[index % colors.length]} ${index * step}deg ${(index + 1) * step}deg`)
    .join(", ");

  face.style.background = `conic-gradient(${gradient})`;
  face.style.setProperty("--wheel-rotation", `${state.wheelRotation[target.id] || 0}deg`);
  face.classList.toggle("spinning", state.spinning[target.id]);
  face.querySelectorAll(".wheel-label").forEach((label) => label.remove());

  state.names.forEach((name, index) => {
    if (!name || index >= segmentCount) return;

    const label = document.createElement("div");
    label.className = "wheel-label";
    label.textContent = name;
    const angle = index * step + step / 2;
    const radiusPercent = segmentCount <= 4 ? 31 : 34;
    const x = 50 + Math.sin((angle * Math.PI) / 180) * radiusPercent;
    const y = 50 - Math.cos((angle * Math.PI) / 180) * radiusPercent;
    label.style.left = `${x}%`;
    label.style.top = `${y}%`;
    label.style.setProperty("--label-rotation", `${angle > 90 && angle < 270 ? angle + 180 : angle}deg`);
    face.append(label);
  });
}

function toggleSpin(targetId) {
  const target = document.querySelector(`#${targetId}`);
  const face = target.querySelector(".wheel-face");
  const button = document.querySelector(`[data-wheel-target="${targetId}"]`);
  const currentRotation = state.wheelRotation[targetId] || 0;

  if (state.spinning[targetId]) {
    const elapsed = performance.now() - state.spinStartedAt[targetId];
    state.wheelRotation[targetId] = (currentRotation + (elapsed / spinDurationMs) * 360) % 360;
    state.spinning[targetId] = false;
    face.classList.remove("spinning");
    face.style.setProperty("--wheel-rotation", `${state.wheelRotation[targetId]}deg`);
    button.textContent = "轉動轉盤";
    return;
  }

  state.spinStartedAt[targetId] = performance.now();
  state.spinning[targetId] = true;
  face.classList.add("spinning");
  button.textContent = "暫停轉盤";
}

function getPeopleCount(commitValue = false) {
  const value = peopleCount.value.trim();

  if (!value) {
    if (commitValue) peopleCount.value = String(state.segmentCount || 4);
    return state.segmentCount || 4;
  }

  const parsedValue = Number.parseInt(value, 10);
  const count = Number.isFinite(parsedValue) ? Math.max(1, Math.min(12, parsedValue)) : state.segmentCount || 4;

  if (commitValue) peopleCount.value = String(count);
  return count;
}

function syncNames(commitCount = false) {
  const count = getPeopleCount(commitCount);
  const typedNames = nameInput.value
    .split(/[、,，\s]+/)
    .map((name) => name.trim())
    .filter(Boolean);

  state.segmentCount = count;
  state.names = Array.from({ length: count }, (_, index) => typedNames[index] || "");
  renderWheel(wheel);
  renderWheel(eventWheel);
}

function addQuestion(type = "問", prompt = "") {
  state.questions.push({ type, prompt });
  renderQuestions();
}

function renderQuestions() {
  questionList.innerHTML = "";

  state.questions.forEach((question, index) => {
    const item = document.createElement("article");
    item.className = "question-item";
    item.innerHTML = `
      <div class="type-row" role="group" aria-label="題型">
        <button class="type-choice ${question.type === "問" ? "active" : ""}" type="button" data-type="問">問</button>
        <button class="type-choice ${question.type === "答" ? "active" : ""}" type="button" data-type="答">答</button>
      </div>
      <label>
        <span>問題：🤔您的題目是...？</span>
        <textarea data-prompt placeholder="寫下第 ${index + 1} 題">${question.prompt}</textarea>
      </label>
    `;

    item.querySelectorAll(".type-choice").forEach((button) => {
      button.addEventListener("click", () => {
        question.type = button.dataset.type;
        renderQuestions();
      });
    });

    item.querySelector("[data-prompt]").addEventListener("input", (event) => {
      question.prompt = event.target.value;
    });

    questionList.append(item);
  });
}

function renderAnswerForm() {
  const hasQuestions = state.questions.some((question) => question.prompt.trim());
  answerEmpty.classList.toggle("hidden", hasQuestions);
  answerForm.classList.toggle("hidden", !hasQuestions);
  submitAnswersButton.classList.toggle("hidden", !hasQuestions);

  answerForm.innerHTML = "";
  state.questions.forEach((question, index) => {
    if (!question.prompt.trim()) return;

    const item = document.createElement("label");
    item.className = "answer-item";
    item.innerHTML = `
      <p>${index + 1}. ${question.type}：${question.prompt}</p>
      <textarea placeholder="寫下你的答案" data-answer-index="${index}">${state.answers[index] || ""}</textarea>
    `;

    item.querySelector("textarea").addEventListener("input", (event) => {
      state.answers[index] = event.target.value;
    });

    answerForm.append(item);
  });
}

function renderEventPage() {
  renderWheel(eventWheel);
  eventPromptList.innerHTML = "";

  state.questions.forEach((question, index) => {
    if (!question.prompt.trim()) return;

    const item = document.createElement("li");
    item.textContent = `${question.type}：${question.prompt}`;
    eventPromptList.append(item);
  });

  const firstAnswer = state.answers.find((answer) => answer && answer.trim());
  answerDisplay.textContent = firstAnswer || "分享尚未開始，請稍待~";
}

tabs.forEach((tab) => {
  tab.addEventListener("click", () => showView(tab.dataset.view));
});

peopleCount.addEventListener("focus", () => {
  shouldReplacePeopleCount = true;
  peopleCount.value = "";
});
peopleCount.addEventListener("pointerdown", () => {
  shouldReplacePeopleCount = true;
});
peopleCount.addEventListener("beforeinput", (event) => {
  if (event.inputType === "insertText" && event.data && !/^\d$/.test(event.data)) {
    event.preventDefault();
    return;
  }

  if (shouldReplacePeopleCount && event.inputType === "insertText" && event.data) {
    event.preventDefault();
    peopleCount.value = event.data;
    shouldReplacePeopleCount = false;
    syncNames();
  }
});
peopleCount.addEventListener("input", () => syncNames());
peopleCount.addEventListener("change", () => syncNames(true));
peopleCount.addEventListener("blur", () => {
  shouldReplacePeopleCount = false;
  syncNames(true);
});
nameInput.addEventListener("input", syncNames);

document.querySelector("#addQuestionButton").addEventListener("click", () => addQuestion());

document.querySelector("#submitQuestionsButton").addEventListener("click", () => {
  askConfirm("出完所有題目了嗎", (done) => {
    if (done) showView("answerView");
  });
});

submitAnswersButton.addEventListener("click", () => {
  askConfirm("確定交卷？", (done) => {
    if (done) showView("eventView");
  });
});

document.querySelector("#feedbackButton").addEventListener("click", () => {
  window.alert("謝謝你的回饋！");
});

confirmYes.addEventListener("click", () => closeConfirm(true));
confirmNo.addEventListener("click", () => closeConfirm(false));

document.querySelectorAll(".spin-button").forEach((button) => {
  button.addEventListener("click", () => toggleSpin(button.dataset.wheelTarget));
});

addQuestion();
syncNames();
showView("homeView");