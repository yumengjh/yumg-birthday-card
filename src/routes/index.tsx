import { createFileRoute } from "@tanstack/react-router";
import { Birthday } from "../card/Birthday";
export const Route = createFileRoute("/")({ component: Birthday });
