import * as Notifications from "expo-notifications";
import { useRouter } from "expo-router";
import { useEffect } from "react";

export function useNotificationNavigation() {
  const router = useRouter();

  useEffect(() => {
    const goToScreenFromNotification = (data: any) => {
      if (data?.type === "new_message" && data?.artisanId) {
        router.push({
          pathname: "/chat/[artisanId]",
          params: { artisanId: String(data.artisanId) },
        });
        return;
      }

      if (data?.type === "new_booking") {
        router.push("/(artisan)/missions");
        return;
      }

      if (data?.type === "booking_status_update") {
        router.push("/(tabs)/requests");
        return;
      }
    };

    const checkInitialNotification = async () => {
      const response = await Notifications.getLastNotificationResponseAsync();

      if (response) {
        const data = response.notification.request.content.data as any;
        goToScreenFromNotification(data);
      }
    };

    checkInitialNotification();

    const subscription =
      Notifications.addNotificationResponseReceivedListener((response) => {
        const data = response.notification.request.content.data as any;
        goToScreenFromNotification(data);
      });

    return () => {
      subscription.remove();
    };
  }, [router]);
}