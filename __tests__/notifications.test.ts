/**
 * Tests du comportement des notifications push.
 * Vérifie la dégradation gracieuse sans configuration EAS.
 */

// Ces variables mock* sont hoistées par babel-jest avec les jest.mock() ci-dessous.
const mockDeviceState = { isDevice: true };
const mockConstantsState = {
  expoConfig: { extra: {} } as Record<string, unknown>,
  easConfig: undefined as undefined | { projectId: string },
};

// __esModule: true est requis pour que _interopRequireWildcard / _interopRequireDefault
// retourne l'objet tel quel, sans ajouter de couche .default supplémentaire.
jest.mock("expo-device", () => ({
  __esModule: true,
  get isDevice() {
    return mockDeviceState.isDevice;
  },
}));

jest.mock("expo-notifications", () => ({
  __esModule: true,
  setNotificationHandler: jest.fn(),
  getPermissionsAsync: jest.fn().mockResolvedValue({ status: "granted" }),
  requestPermissionsAsync: jest.fn().mockResolvedValue({ status: "granted" }),
  getExpoPushTokenAsync: jest.fn().mockResolvedValue({ data: "ExponentPushToken[test123]" }),
  AndroidImportance: { MAX: 5 },
  setNotificationChannelAsync: jest.fn(),
}));

jest.mock("expo-constants", () => ({
  __esModule: true,
  default: mockConstantsState,
}));

jest.mock("react-native", () => ({ Platform: { OS: "ios" } }));
jest.mock("../src/lib/supabase", () => ({
  supabase: {
    from: () => ({ upsert: jest.fn().mockResolvedValue({ error: null }) }),
    auth: { getSession: jest.fn().mockResolvedValue({ data: { session: null } }) },
  },
}));

// Chargé une seule fois — les mutations des états mock sont reflétées dynamiquement.
const { registerForPushNotificationsAsync } = require("../src/lib/notifications");

describe("Notifications push — dégradation gracieuse", () => {
  beforeEach(() => {
    mockDeviceState.isDevice = true;
    mockConstantsState.expoConfig = { extra: {} };
    mockConstantsState.easConfig = undefined;
    jest.clearAllMocks();
    const Notifications = require("expo-notifications");
    Notifications.getPermissionsAsync.mockResolvedValue({ status: "granted" });
    Notifications.requestPermissionsAsync.mockResolvedValue({ status: "granted" });
    Notifications.getExpoPushTokenAsync.mockResolvedValue({ data: "ExponentPushToken[test123]" });
  });

  it("retourne {success: false, reason: 'no_eas_project_id'} si projectId absent", async () => {
    const result = await registerForPushNotificationsAsync();

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.reason).toBe("no_eas_project_id");
    }
  });

  it("retourne {success: true, token} si projectId présent et permission accordée", async () => {
    mockConstantsState.expoConfig = {
      extra: { eas: { projectId: "test-project-123" } },
    };

    const result = await registerForPushNotificationsAsync();

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.token).toBe("ExponentPushToken[test123]");
    }
  });

  it("retourne {success: false, reason: 'permission_denied'} si permission refusée", async () => {
    mockConstantsState.expoConfig = {
      extra: { eas: { projectId: "test-project-123" } },
    };
    const Notifications = require("expo-notifications");
    Notifications.getPermissionsAsync.mockResolvedValueOnce({ status: "denied" });
    Notifications.requestPermissionsAsync.mockResolvedValueOnce({ status: "denied" });

    const result = await registerForPushNotificationsAsync();

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.reason).toBe("permission_denied");
    }
  });

  it("retourne {success: false, reason: 'not_a_device'} en simulateur", async () => {
    mockDeviceState.isDevice = false;

    const result = await registerForPushNotificationsAsync();

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.reason).toBe("not_a_device");
    }
  });
});
