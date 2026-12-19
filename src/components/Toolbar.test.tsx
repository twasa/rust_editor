import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Toolbar } from "./Toolbar";
import { useEditorStore } from "../store/editorStore";

describe("Toolbar", () => {
  it("renders Open File button and invokes openFile on click", async () => {
    const spy = vi.fn().mockResolvedValue(undefined);
    useEditorStore.setState({ openFile: spy });

    render(<Toolbar />);
    const openFileBtn = screen.getByTitle(/Ctrl\+O/);
    expect(openFileBtn).toBeInTheDocument();

    await userEvent.click(openFileBtn);
    expect(spy).toHaveBeenCalledTimes(1);
  });
});
