const THEME_NAMES = {
  1: "Общие положения, права и обязанности (гл. 1–6)",
  2: "Дорожные знаки и разметка (прил. 2, 3)",
  3: "Светофоры, регулировщик, перекрёстки (гл. 7, 13, прил. 1)",
  4: "Маневрирование, скорость, обгон, остановка (гл. 8–12, 19)",
  5: "Переезды, автомагистрали, перевозки, буксировка (гл. 14–18, 20–25)",
  6: "Допуск ТС, неисправности (гл. 26, прил. 4, 5)",
  7: "Ответственность, безопасность, первая помощь",
};
const THEMES = Object.keys(THEME_NAMES).map(Number);
const TICKETS = Array.from({ length: 10 }, (_, i) => i + 1);

const $ = (id) => document.getElementById(id);

// photo_key -> полный URL картинки в SeaweedFS.
// Уже абсолютные ссылки (демо-данные и т.п.) возвращаются как есть.
// По умолчанию — относительный путь /media (его проксирует nginx на SeaweedFS).
const MEDIA_BASE = (window.MEDIA_BASE ?? "/media").replace(/\/+$/, "");
const mediaUrl = (key) => {
  if (/^(https?:)?\/\//.test(key) || key.startsWith("data:")) return key;
  const path = key.replace(/^\/+/, "").split("/").map(encodeURIComponent).join("/");
  return `${MEDIA_BASE}/${path}`;
};

class ApiClient {
  #baseUrl;
  #timeoutMs;

  constructor(baseUrl, timeoutMs = 2500) {
    this.#baseUrl = baseUrl;
    this.#timeoutMs = timeoutMs;
  }

  async #request(theme, ticket) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), this.#timeoutMs);
    try {
      const r = await fetch(`${this.#baseUrl}/api/questions?theme=${theme}&ticket=${ticket}`, { signal: ctrl.signal });
      if (!r.ok) throw new Error(r.status);
      return await r.json();
    } finally { clearTimeout(timer); }
  }

  getTicket(theme, ticket) {
    return this.#request(theme, ticket);
  }

  async getAll() {
    const jobs = THEMES.flatMap((th) => TICKETS.map((tk) => this.#request(th, tk).catch(() => null)));
    const res = await Promise.all(jobs);
    if (res.every((r) => r === null)) throw new Error("API недоступен");
    return res.flat().filter(Boolean);
  }
}

class Quiz {
  #questions;
  #answered;
  #index = 0;
  #score = 0;

  constructor(questions) {
    this.#questions = questions;
    this.#answered = questions.map(() => null);
  }

  get total() { return this.#questions.length; }
  get index() { return this.#index; }
  get score() { return this.#score; }
  get errors() { return this.total - this.#score; }
  get current() { return this.#questions[this.#index]; }
  get currentAnswer() { return this.#answered[this.#index]; }
  get isFirst() { return this.#index === 0; }
  get isLast() { return this.#index === this.total - 1; }
  get answeredCount() { return this.#answered.filter((a) => a !== null).length; }
  get wrongCount() { return this.answeredCount - this.#score; }
  get leftCount() { return this.total - this.answeredCount; }

  // "ok" — ответил верно, "bad" — ошибся, "todo" — ещё не отвечал
  statusAt(i) {
    const a = this.#answered[i];
    if (a === null) return "todo";
    return this.#questions[i].answers[a].is_correct ? "ok" : "bad";
  }

  answer(idx) {
    if (this.currentAnswer !== null) return false;
    this.#answered[this.#index] = idx;
    if (this.current.answers[idx].is_correct) this.#score++;
    return true;
  }

  next() { if (!this.isLast) this.#index++; }
  prev() { if (!this.isFirst) this.#index--; }
  goTo(i) { if (i >= 0 && i < this.total) this.#index = i; }

  get tag() { throw new Error("tag не реализован"); }
  get title() { return ""; }
  verdict() { throw new Error("verdict не реализован"); }
}

class ThemeQuiz extends Quiz {
  get tag() { return `Тема ${this.current.theme} · Билет ${this.current.ticket}`; }

  verdict() {
    const p = this.score / this.total;
    return p === 1 ? "Безупречно. Ни одной ошибки."
      : p >= 0.8 ? "Отличный результат."
      : p >= 0.6 ? "Неплохо, но стоит повторить ошибки."
      : "Нужно ещё подготовиться, попробуйте снова.";
  }
}

class ExamQuiz extends Quiz {
  static SIZE = 25;
  static MAX_ERRORS = 2;

  static pick(all) {
    const a = [...all];
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a.slice(0, ExamQuiz.SIZE);
  }

  constructor(questions) { super(ExamQuiz.pick(questions)); }

  get passed() { return this.errors <= ExamQuiz.MAX_ERRORS; }
  get tag() { return "Контрольный зачёт"; }
  get title() { return this.passed ? "Зачёт сдан" : "Зачёт не сдан"; }
  get titleClass() { return this.passed ? "pass" : "fail"; }

  verdict() { return `Ошибок: ${this.errors}. Допустимо не более ${ExamQuiz.MAX_ERRORS}.`; }
}

class Screen {
  constructor(id) { this.el = $("screen-" + id); }

  show() {
    document.querySelectorAll(".screen").forEach((s) => s.classList.remove("active"));
    this.el.classList.add("active");
  }
}

class StartScreen extends Screen {
  #theme = 1;
  #ticket = 1;
  #kind = "theme";

  constructor(onStart) {
    super("start");
    this.onStart = onStart;
    this.btn = $("btn-start");
    this.btn.onclick = () => this.onStart(this.#kind, this.#theme, this.#ticket);
    $("tab-theme").onclick = () => this.#setKind("theme");
    $("tab-exam").onclick = () => this.#setKind("exam");
    this.#renderChips($("themes"), THEMES, (v) => this.#theme = v, () => this.#theme, (v) => "Тема " + v);
    this.#renderChips($("tickets"), TICKETS, (v) => this.#ticket = v, () => this.#ticket);
    $("theme-name").textContent = THEME_NAMES[this.#theme];
    $("exam-info").textContent = `${ExamQuiz.SIZE} случайных вопросов из всех тем. Допускается не более ${ExamQuiz.MAX_ERRORS} ошибок.`;
    this.#setKind("theme");
  }

  #renderChips(el, items, set, get, label) {
    el.innerHTML = "";
    items.forEach((v) => {
      const b = document.createElement("button");
      b.className = "chip" + (get() === v ? " on" : "");
      b.textContent = label ? label(v) : v;
      b.onclick = () => {
        set(v);
        this.#renderChips(el, items, set, get, label);
        $("theme-name").textContent = THEME_NAMES[this.#theme];
      };
      el.appendChild(b);
    });
  }

  #setKind(kind) {
    this.#kind = kind;
    $("tab-theme").classList.toggle("on", kind === "theme");
    $("tab-exam").classList.toggle("on", kind === "exam");
    $("pick").hidden = kind === "exam";
    $("exam-info").hidden = kind !== "exam";
  }

  setBusy(busy) { this.btn.disabled = busy; }
  setError(msg) { $("error").textContent = msg; }
}

class QuizScreen extends Screen {
  #quiz = null;

  constructor(onFinish) {
    super("quiz");
    this.onFinish = onFinish;
    $("btn-prev").onclick = () => { this.#quiz.prev(); this.render(); };
    $("btn-next").onclick = () => this.#quiz.isLast ? this.onFinish() : (this.#quiz.next(), this.render());
  }

  load(quiz) { this.#quiz = quiz; this.#buildStrip(); this.render(); }

  // Полоса статуса: по сегменту на вопрос, клик — переход к вопросу
  #buildStrip() {
    const strip = $("strip");
    strip.innerHTML = "";
    for (let i = 0; i < this.#quiz.total; i++) {
      const seg = document.createElement("button");
      seg.className = "seg";
      seg.title = `Вопрос ${i + 1}`;
      seg.setAttribute("aria-label", `Перейти к вопросу ${i + 1}`);
      seg.onclick = () => { this.#quiz.goTo(i); this.render(); };
      strip.appendChild(seg);
    }
  }

  #paintStrip() {
    const quiz = this.#quiz;
    [...$("strip").children].forEach((seg, i) => {
      seg.dataset.state = quiz.statusAt(i);
      seg.classList.toggle("cur", i === quiz.index);
    });
    $("stat-ok").textContent = quiz.score;
    $("stat-bad").textContent = quiz.wrongCount;
    $("stat-left").textContent = quiz.leftCount;
  }

  render() {
    const quiz = this.#quiz;
    const q = quiz.current;
    $("counter").textContent = `Вопрос ${quiz.index + 1} из ${quiz.total}`;
    $("tag").textContent = quiz.tag;
    this.#paintStrip();
    $("question").textContent = q.question;

    const img = $("photo");
    img.hidden = !q.photo_key;
    if (q.photo_key) img.src = mediaUrl(q.photo_key);

    const box = $("answers");
    box.innerHTML = "";
    q.answers.forEach((a, idx) => {
      const b = document.createElement("button");
      b.className = "answer";
      b.innerHTML = `<span class="n">${idx + 1}</span><span></span>`;
      b.lastChild.textContent = a.text;
      b.onclick = () => this.#choose(idx);
      box.appendChild(b);
    });

    $("explain").hidden = true;
    if (quiz.currentAnswer !== null) this.#reveal(quiz.currentAnswer);
    $("btn-prev").disabled = quiz.isFirst;
    $("btn-next").disabled = quiz.currentAnswer === null;
    $("btn-next").textContent = quiz.isLast ? "Завершить" : "Далее →";
  }

  #choose(idx) {
    if (!this.#quiz.answer(idx)) return;
    this.#reveal(idx);
    $("btn-next").disabled = false;
    this.#paintStrip();
  }

  #reveal(idx) {
    const q = this.#quiz.current;
    document.querySelectorAll(".answer").forEach((el, i) => {
      el.classList.add("locked");
      if (q.answers[i].is_correct) el.classList.add("correct");
      else if (i === idx) el.classList.add("wrong");
    });
    if (q.explanation) { $("explain").textContent = q.explanation; $("explain").hidden = false; }
  }
}

class ResultScreen extends Screen {
  constructor(onRetry, onHome) {
    super("result");
    $("btn-retry").onclick = onRetry;
    $("btn-home").onclick = onHome;
  }

  render(quiz) {
    $("score").innerHTML = `${quiz.score}<small> / ${quiz.total}</small>`;
    const title = $("result-title");
    title.className = "result-title";
    title.textContent = quiz.title;
    if (quiz.titleClass) title.classList.add(quiz.titleClass);
    $("verdict").textContent = quiz.verdict();
  }
}

class App {
  #api;
  #last = null;
  #quiz = null;

  constructor(api) {
    this.#api = api;
    this.start = new StartScreen((kind, theme, ticket) => this.#begin(kind, theme, ticket));
    this.quiz = new QuizScreen(() => this.#finish());
    this.result = new ResultScreen(() => this.#retry(), () => this.start.show());
  }

  #setMode(online) {
    const m = $("mode");
    m.textContent = online ? "подключено к API" : "нет связи с API";
    m.classList.toggle("off", !online);
  }

  async #load(kind, theme, ticket) {
    if (kind === "exam") return new ExamQuiz(await this.#api.getAll());
    return new ThemeQuiz(await this.#api.getTicket(theme, ticket));
  }

  async #begin(kind, theme, ticket) {
    this.#last = { kind, theme, ticket };
    this.start.setError("");
    this.start.setBusy(true);
    try {
      const quiz = await this.#load(kind, theme, ticket);
      this.#setMode(true);
      if (!quiz.total) { this.start.setError("Для этого выбора вопросов пока нет."); return; }
      this.#quiz = quiz;
      this.quiz.load(quiz);
      this.quiz.show();
    } catch {
      this.#setMode(false);
      this.start.setError("Не удалось загрузить вопросы: сервер не отвечает.");
    } finally { this.start.setBusy(false); }
  }

  #finish() {
    this.result.render(this.#quiz);
    this.result.show();
  }

  #retry() {
    const { kind, theme, ticket } = this.#last;
    return this.#begin(kind, theme, ticket);
  }
}

new App(new ApiClient(window.API_BASE || ""));