"use client";

import { Component } from "react";
import {
  Bell,
  CheckCircle2,
  CircleAlert,
  Info,
  TriangleAlert,
} from "lucide-react";

import { Button } from "@/src/components/ui/button";
import { Card } from "@/src/components/ui/card";
import { Toast } from "@/src/components/ui/toast";

export class FeedbackSections extends Component<Record<string, never>> {
  render() {
    return (
      <Card
        bordered
        borderColor="accent"
        contentAlign="start"
        contentClassName="flex-wrap"
        contentDirection="row"
        description="System alerts appear as toasts. Press a button to preview each style."
        title="Toast"
        variant="secondary"
      >
        <Button
          startContent={<Info size={18} />}
          variant="primary"
          onPress={() =>
            Toast.alert({
              description: "System is ready.",
              status: "accent",
              title: "Info",
            })
          }
        >
          Info
        </Button>
        <Button
          startContent={<CheckCircle2 size={18} />}
          variant="primary"
          onPress={() =>
            Toast.alert({
              description: "Data check completed.",
              status: "success",
              title: "Success",
            })
          }
        >
          Success
        </Button>
        <Button
          startContent={<TriangleAlert size={18} />}
          variant="outline"
          onPress={() =>
            Toast.alert({
              description: "Some items need another review.",
              status: "warning",
              title: "Warning",
            })
          }
        >
          Warning
        </Button>
        <Button
          startContent={<CircleAlert size={18} />}
          variant="danger"
          onPress={() =>
            Toast.alert({
              description: "Something went wrong.",
              status: "danger",
              title: "Error",
            })
          }
        >
          Error
        </Button>
        <Button
          startContent={<Bell size={18} />}
          variant="outline"
          onPress={() =>
            Toast.info("Notification", {
              description: "A standard notification toast.",
            })
          }
        >
          Notification
        </Button>
      </Card>
    );
  }
}
