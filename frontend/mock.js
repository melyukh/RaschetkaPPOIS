const MOCK = [
  { theme: 1, ticket: 1, number: 1, source: "test", photo_url: null,
    question: "Можно ли выехать на встречную полосу для обгона на сплошной линии?",
    explanation: "Обгон на сплошной линии разметки 1.1 запрещён.",
    answers: [{ text: "Да", is_correct: false }, { text: "Нет", is_correct: true }] },
  { theme: 1, ticket: 1, number: 2, source: "test", photo_url: null,
    question: "Какой сигнал светофора запрещает движение?",
    explanation: "Красный сигнал запрещает движение независимо от обстановки.",
    answers: [{ text: "Красный сигнал светофора", is_correct: true }, { text: "Жёлтый мигающий сигнал", is_correct: false }, { text: "Зелёный сигнал", is_correct: false }] },
  { theme: 1, ticket: 2, number: 3, source: "test", photo_url: null,
    question: "Какая максимальная скорость разрешена на загородной дороге для легкового автомобиля?",
    explanation: "Вне населённых пунктов легковым автомобилям разрешено до 90 км/ч, если не установлено иное.",
    answers: [{ text: "60 км/ч", is_correct: false }, { text: "90 км/ч", is_correct: true }, { text: "110 км/ч", is_correct: false }] },
  { theme: 2, ticket: 1, number: 4, source: "test", photo_url: null,
    question: "Что необходимо сделать перед знаком «Уступите дорогу»?",
    explanation: "Перед знаком «Уступите дорогу» необходимо пропустить транспорт на главной дороге.",
    answers: [{ text: "Уступить дорогу", is_correct: true }, { text: "Проехать первым", is_correct: false }] }
];
