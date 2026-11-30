let _appStateListeners = [];

const AppStateMock = {
  currentState: "active",
  addEventListener: jest.fn((event, handler) => {
    _appStateListeners.push(handler);
    return {
      remove: jest.fn(() => {
        _appStateListeners = _appStateListeners.filter((h) => h !== handler);
      }),
    };
  }),
  // Utilitaire de test : émet un changement d'état
  _emit(nextState) {
    _appStateListeners.forEach((h) => h(nextState));
  },
  _reset() {
    _appStateListeners = [];
    this.currentState = "active";
    this.addEventListener.mockClear();
  },
};

module.exports = {
  Platform: {
    OS: "ios",
    select: (spec) => spec.ios ?? spec.default ?? null,
  },
  AppState: AppStateMock,
  Animated: {
    Value: jest.fn().mockImplementation((v) => ({
      _value: v,
      interpolate: jest.fn(),
    })),
    timing: jest.fn().mockReturnValue({ start: jest.fn((cb) => cb && cb()) }),
    View: "Animated.View",
  },
};
