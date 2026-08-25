"use client";

import { Component } from "react";
import { Alert } from "@/src/components/alert";
import { Button } from "@/src/components/button";
import { Card } from "@/src/components/card";
import { Input } from "@/src/components/input";
import { PageHeading } from "@/src/components/page-heading";
import { Toast } from "@/src/components/toast";
import { application } from "@/src/core/application";

class SandboxPage extends Component {
  render() {
    const page = application.pages.getRequired("sandbox");

    return (
      <div className="mx-auto w-full flex flex-col gap-8 px-6 py-10">
        <Toast />
        <PageHeading page={page} />
        <Card
          className="gap-6 items-center"
          borderColor="accent"
          borderWidth="medium"
          contentAlign="center"
          contentDirection="row"
          title={"Card"}
          variant="secondary"
        >
          <Button
            bordered
            borderColor="accent"
            onPress={() => console.log("test eiei")}
            variant="primary"
          >
            primary
          </Button>
          <Button
            bordered
            borderColor="separator"
            onPress={() => console.log("test eiei")}
            variant="secondary"
          >
            secondary
          </Button>
          <Button
            bordered
            borderColor="danger"
            onPress={() => console.log("test eiei")}
            variant="danger"
          >
            danger
          </Button>
          <Button
            bordered
            borderColor="foreground"
            onPress={() => console.log("test eiei")}
            variant="ghost"
          >
            ghost
          </Button>
          <Button
            bordered
            borderColor="warning"
            onPress={() => console.log("test eiei")}
            variant="outline"
          >
            outline
          </Button>
        </Card>
      </div >
    );
  }
}

export default SandboxPage;
