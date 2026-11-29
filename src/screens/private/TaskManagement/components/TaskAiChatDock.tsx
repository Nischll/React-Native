import { useTaskAiChat, useTaskAiModelStatus } from "@/src/api/taskAi.api";
import AppButton from "@/src/components/ui/AppButton";
import AppIcon from "@/src/components/ui/AppIcon";
import { useAuth } from "@/src/providers/AuthProvider";
import {
  TaskAiResourceResult,
  TaskAiSimilarExample,
  extractTaskAiChatData,
  taskAiAssistantPrimaryText,
  taskAiErrorMessage,
} from "@/src/types/taskAi.types";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Keyboard,
  LayoutChangeEvent,
  PanResponder,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";
import DashboardShortcuts from "./DashboardShortcuts";
import TaskAiResourceMatches from "./TaskAiResourceMatches";
import TaskAiTrainControls from "./TaskAiTrainControls";

const POS_STORAGE_KEY = "task-ai-chat-dock-pos";
const EDGE_PAD = 16;
const PANEL_GAP = 12;
const DRAG_THRESHOLD = 6;
const FAB_H = 48;
const PLUS_SIZE = 48;
const CLUSTER_GAP = 8;
const ASK_W = 120;
const ASK_W_COMPACT = 102;
const FAB_W = PLUS_SIZE + CLUSTER_GAP + ASK_W;

type DockPos = { x: number; y: number };
type Size = { w: number; h: number };

function clampFab(
  pos: DockPos,
  bounds: Size,
  fab: Size,
): DockPos {
  const maxX = Math.max(EDGE_PAD, bounds.w - fab.w - EDGE_PAD);
  const maxY = Math.max(EDGE_PAD, bounds.h - fab.h - EDGE_PAD);
  return {
    x: Math.min(Math.max(EDGE_PAD, pos.x), maxX),
    y: Math.min(Math.max(EDGE_PAD, pos.y), maxY),
  };
}

function panelSize(bounds: Size) {
  const compact = bounds.w < 390;
  const panelW = compact
    ? Math.min(420, Math.max(0, bounds.w - EDGE_PAD * 1.25))
    : Math.min(360, Math.max(0, bounds.w - EDGE_PAD * 2));
  const maxPanelH = Math.max(200, bounds.h - FAB_H - PANEL_GAP - EDGE_PAD * 2);
  const panelH = Math.min(maxPanelH, Math.min(420, bounds.h * 0.7));
  return { panelW, panelH };
}

function placePanel(
  fabPos: DockPos,
  fab: Size,
  bounds: Size,
  panel: Size,
) {
  const maxLeft = Math.max(EDGE_PAD, bounds.w - panel.w - EDGE_PAD);
  let left = Math.min(
    Math.max(EDGE_PAD, fabPos.x + fab.w - panel.w),
    maxLeft,
  );

  const aboveTop = fabPos.y - PANEL_GAP - panel.h;
  const belowTop = fabPos.y + fab.h + PANEL_GAP;
  let top = aboveTop;
  let height = panel.h;

  if (aboveTop < EDGE_PAD) {
    if (belowTop + panel.h <= bounds.h - EDGE_PAD) {
      top = belowTop;
    } else {
      height = Math.max(180, fabPos.y - PANEL_GAP - EDGE_PAD);
      top = EDGE_PAD;
    }
  }

  const maxTop = Math.max(EDGE_PAD, bounds.h - height - EDGE_PAD);
  top = Math.min(Math.max(EDGE_PAD, top), maxTop);
  return { left, top, width: panel.w, height };
}

type ChatMessage = {
  id: string;
  role: "user" | "assistant";
  text: string;
  rationale?: string | null;
  examples?: TaskAiSimilarExample[];
  resources?: TaskAiResourceResult[];
  resourceMessage?: string | null;
};

type Props = {
  /** Extra space reserved at the bottom (sibling FAB). */
  bottomReserve?: number;
  /** sidebar = anchored context buttons at bottom-right, floating = draggable cluster */
  mode?: "sidebar" | "floating";
};

export default function TaskAiChatDock({
  bottomReserve = 0,
  mode = "floating",
}: Props) {
  const sidebarMode = mode === "sidebar";
  const { buildingId } = useAuth();
  const chatMut = useTaskAiChat();
  const { modelReady } = useTaskAiModelStatus(true);

  const [open, setOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [input, setInput] = useState("");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [pos, setPos] = useState<DockPos | null>(null);
  const [fabSize, setFabSize] = useState({ w: FAB_W, h: FAB_H });
  const [keyboardH, setKeyboardH] = useState(0);

  const listRef = useRef<ScrollView>(null);
  const posRef = useRef<DockPos | null>(null);
  const boundsRef = useRef({ w: 0, h: 0, bottomReserve: 0, keyboardH: 0 });
  const loadedRef = useRef(false);
  const dragRef = useRef<{
    origX: number;
    origY: number;
    moved: boolean;
  } | null>(null);

  const fabSizeRef = useRef({ w: FAB_W, h: FAB_H });

  const usable = () => {
    const b = boundsRef.current;
    return {
      w: b.w,
      h: Math.max(0, b.h - b.keyboardH - b.bottomReserve),
    };
  };

  const applyPos = useCallback((next: DockPos, persist = false) => {
    const clamped = clampFab(next, usable(), fabSizeRef.current);
    posRef.current = clamped;
    setPos(clamped);
    if (persist) {
      AsyncStorage.setItem(POS_STORAGE_KEY, JSON.stringify(clamped)).catch(
        () => undefined,
      );
    }
  }, []);

  useEffect(() => {
    posRef.current = pos;
  }, [pos]);

  useEffect(() => {
    if (open || shortcutsOpen) setMenuOpen(false);
  }, [open, shortcutsOpen]);

  useEffect(() => {
    boundsRef.current = { ...boundsRef.current, bottomReserve, keyboardH };
    if (posRef.current) applyPos(posRef.current);
  }, [bottomReserve, keyboardH, applyPos]);

  useEffect(() => {
    const show = Keyboard.addListener("keyboardDidShow", (e) => {
      setKeyboardH(e.endCoordinates.height);
    });
    const hide = Keyboard.addListener("keyboardDidHide", () => setKeyboardH(0));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);

  const onFabLayout = (e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    if (width < 8 || height < 8) return;
    const prev = fabSizeRef.current;
    if (Math.abs(prev.w - width) < 1 && Math.abs(prev.h - height) < 1) return;
    fabSizeRef.current = { w: width, h: height };
    setFabSize({ w: width, h: height });
    if (posRef.current) applyPos(posRef.current);
  };

  const onOverlayLayout = (e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    if (width < 8 || height < 8) return;
    boundsRef.current = { ...boundsRef.current, w: width, h: height };
    if (sidebarMode) {
      const area = usable();
      const fab = fabSizeRef.current;
      if (posRef.current) {
        applyPos(posRef.current);
      } else {
        applyPos({
          x: Math.max(EDGE_PAD, area.w - fab.w - EDGE_PAD),
          y: Math.max(EDGE_PAD, area.h - fab.h - EDGE_PAD),
        });
      }
      return;
    }
    if (loadedRef.current) {
      if (posRef.current) applyPos(posRef.current);
      return;
    }
    loadedRef.current = true;
    (async () => {
      let saved: DockPos | null = null;
      try {
        const raw = await AsyncStorage.getItem(POS_STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw) as DockPos;
          if (typeof parsed?.x === "number" && typeof parsed?.y === "number") {
            saved = parsed;
          }
        }
      } catch {
        saved = null;
      }
      const area = usable();
      const fab = fabSizeRef.current;
      const fallback: DockPos = {
        x: Math.max(EDGE_PAD, area.w - fab.w - EDGE_PAD),
        y: Math.max(EDGE_PAD, area.h - fab.h - EDGE_PAD),
      };
      applyPos(saved ?? fallback);
    })();
  };

  useEffect(() => {
    if (!open) return;
    const t = setTimeout(() => {
      listRef.current?.scrollToEnd({ animated: true });
    }, 50);
    return () => clearTimeout(t);
  }, [messages, chatMut.isPending, open]);

  const beginDrag = () => {
    const current = posRef.current;
    if (!current) return;
    dragRef.current = {
      origX: current.x,
      origY: current.y,
      moved: false,
    };
  };

  const moveDrag = (dx: number, dy: number) => {
    const drag = dragRef.current;
    if (!drag) return;
    if (Math.hypot(dx, dy) > DRAG_THRESHOLD) drag.moved = true;
    applyPos({ x: drag.origX + dx, y: drag.origY + dy });
  };

  const endDrag = (toggleIfTap: boolean) => {
    const drag = dragRef.current;
    if (drag?.moved) {
      const current = posRef.current;
      if (current) applyPos(current, true);
    } else if (toggleIfTap) {
      setOpen((v) => !v);
    }
    dragRef.current = null;
  };

  const fabPan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: (_, g) =>
        Math.hypot(g.dx, g.dy) > DRAG_THRESHOLD,
      onPanResponderGrant: beginDrag,
      onPanResponderMove: (_, g) => moveDrag(g.dx, g.dy),
      onPanResponderRelease: () => endDrag(true),
      onPanResponderTerminate: () => endDrag(false),
    }),
  ).current;

  const headerPan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => false,
      onMoveShouldSetPanResponder: (_, g) =>
        Math.hypot(g.dx, g.dy) > DRAG_THRESHOLD,
      onPanResponderGrant: beginDrag,
      onPanResponderMove: (_, g) => moveDrag(g.dx, g.dy),
      onPanResponderRelease: () => endDrag(false),
      onPanResponderTerminate: () => endDrag(false),
    }),
  ).current;

  const sidebarFabPan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onStartShouldSetPanResponderCapture: () => true,
      onMoveShouldSetPanResponder: (_, g) =>
        Math.hypot(g.dx, g.dy) > DRAG_THRESHOLD,
      onMoveShouldSetPanResponderCapture: (_, g) =>
        Math.hypot(g.dx, g.dy) > DRAG_THRESHOLD,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: beginDrag,
      onPanResponderMove: (_, g) => moveDrag(g.dx, g.dy),
      onPanResponderRelease: () => {
        const drag = dragRef.current;
        if (drag?.moved) {
          const current = posRef.current;
          if (current) applyPos(current, true);
        } else {
          if (open) setOpen(false);
          setMenuOpen((v) => !v);
        }
        dragRef.current = null;
      },
      onPanResponderTerminate: () => {
        const drag = dragRef.current;
        if (drag?.moved) {
          const current = posRef.current;
          if (current) applyPos(current, true);
        }
        dragRef.current = null;
      },
    }),
  ).current;

  const send = () => {
    const question = input.trim();
    if (!question || chatMut.isPending || !modelReady) return;

    setMessages((prev) => [
      ...prev,
      { id: `u-${Date.now()}`, role: "user", text: question },
    ]);
    setInput("");

    chatMut.mutate(
      {
        question,
        buildingId: buildingId != null && buildingId > 0 ? buildingId : null,
      },
      {
        onSuccess: (response) => {
          const data = extractTaskAiChatData(response);
          const resources = Array.isArray(data?.resourceResults)
            ? data!.resourceResults!
            : [];
          const suggestion = data?.suggestedActionTaken?.trim();
          const resourceMsg = data?.resourceMessage?.trim();
          setMessages((prev) => [
            ...prev,
            {
              id: `a-${Date.now()}`,
              role: "assistant",
              text: taskAiAssistantPrimaryText(data),
              rationale: suggestion || resourceMsg ? data?.rationale : null,
              examples: Array.isArray(data?.similarExamples)
                ? data!.similarExamples!
                : [],
              resources,
              resourceMessage: suggestion ? resourceMsg : null,
            },
          ]);
        },
        onError: (error) => {
          setMessages((prev) => [
            ...prev,
            {
              id: `a-${Date.now()}`,
              role: "assistant",
              text: taskAiErrorMessage(error),
            },
          ]);
        },
      },
    );
  };

  const area = usable();
  const compactUi = area.w < 390;
  const askW = compactUi ? ASK_W_COMPACT : ASK_W;
  const dynamicFabW = sidebarMode ? PLUS_SIZE : PLUS_SIZE + CLUSTER_GAP + askW;
  const { panelW, panelH } = panelSize(area);
  const panel = pos
    ? placePanel(pos, fabSize, area, { w: panelW, h: panelH })
    : null;

  return (
    <View
      pointerEvents="box-none"
      style={{
        position: "absolute",
        left: 0,
        right: 0,
        top: 0,
        bottom: 0,
        zIndex: 40,
        overflow: "visible",
      }}
      onLayout={onOverlayLayout}
    >
      {open && pos && panel ? (
        <View
          className="overflow-hidden rounded-2xl border border-slate-200 bg-white"
          style={{
            position: "absolute",
            left: panel.left,
            top: panel.top,
            width: panel.width,
            height: panel.height,
            shadowColor: "#000",
            shadowOpacity: 0.12,
            shadowRadius: 12,
            shadowOffset: { width: 0, height: 4 },
            elevation: 8,
          }}
        >
              <View className="border-b border-slate-200 bg-slate-50">
                <View className="flex-row items-center px-2 py-2">
                  <View
                    className="min-w-0 flex-1 px-1 py-0.5"
                    {...headerPan.panHandlers}
                  >
                    <View className="flex-row items-center gap-1.5">
                      <AppIcon name="menu-outline" size={16} color="#94A3B8" />
                      <AppIcon
                        name="sparkles-outline"
                        size={16}
                        color="#453956"
                      />
                      <Text
                        className="flex-1 text-sm font-semibold text-slate-900"
                        numberOfLines={1}
                      >
                        Ask Task AI
                      </Text>
                    </View>
                    <Text
                      className="pl-5 text-[11px] text-slate-500"
                      numberOfLines={1}
                    >
                      {!modelReady
                        ? "Model not ready — retrain below to continue"
                        : "Describe an issue to get a suggested action"}
                    </Text>
                  </View>
                  <Pressable
                    onPress={() => setOpen(false)}
                    hitSlop={10}
                    accessibilityRole="button"
                    accessibilityLabel="Close chat"
                    style={{
                      height: 36,
                      width: 36,
                      marginLeft: 4,
                      borderRadius: 18,
                      backgroundColor: "#E2E8F0",
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <AppIcon name="close" size={18} color="#453956" />
                  </Pressable>
                </View>
                <View className="border-t border-slate-100 bg-white px-3 py-2">
                  <TaskAiTrainControls />
                </View>
              </View>

              <ScrollView
                ref={listRef}
                className="flex-1 px-3 py-3"
                keyboardShouldPersistTaps="handled"
              >
                {messages.length === 0 ? (
                  <View className="rounded-lg border border-dashed border-slate-200 bg-slate-50 px-3 py-4">
                    <Text className="text-center text-xs text-slate-500">
                      Water leaking from ceiling in unit 1203
                    </Text>
                  </View>
                ) : (
                  messages.map((m) => (
                    <View
                      key={m.id}
                      className={`mb-3 flex-row ${
                        m.role === "user" ? "justify-end" : "justify-start"
                      }`}
                    >
                      <View
                        className={`max-w-[90%] rounded-2xl px-3 py-2 ${
                          m.role === "user"
                            ? "bg-primary"
                            : "border border-slate-200 bg-slate-50"
                        }`}
                      >
                        <Text
                          className={`text-sm leading-5 ${
                            m.role === "user" ? "text-white" : "text-slate-800"
                          }`}
                        >
                          {m.text}
                        </Text>
                        {m.role === "assistant" && m.rationale?.trim() ? (
                          <Text className="mt-1.5 text-[11px] leading-4 text-slate-500">
                            {m.rationale}
                          </Text>
                        ) : null}
                        {m.role === "assistant" &&
                        m.resourceMessage?.trim() ? (
                          <Text className="mt-1.5 text-[11px] font-medium text-slate-800">
                            {m.resourceMessage}
                          </Text>
                        ) : null}
                        {m.role === "assistant" &&
                        m.examples &&
                        m.examples.length > 0 ? (
                          <View className="mt-2 border-t border-slate-200 pt-2">
                            {m.examples.slice(0, 3).map((ex) => (
                              <Text
                                key={ex.taskId}
                                className="mb-1 text-[11px] text-slate-500"
                              >
                                <Text className="font-semibold text-slate-700">
                                  {ex.title?.trim() || `Task #${ex.taskId}`}
                                </Text>
                                {ex.actionTaken?.trim()
                                  ? ` — ${ex.actionTaken}`
                                  : ""}
                              </Text>
                            ))}
                          </View>
                        ) : null}
                        {m.role === "assistant" &&
                        m.resources &&
                        m.resources.length > 0 ? (
                          <TaskAiResourceMatches resources={m.resources} />
                        ) : null}
                      </View>
                    </View>
                  ))
                )}
                {chatMut.isPending ? (
                  <View className="mb-2 flex-row justify-start">
                    <View className="flex-row items-center gap-2 rounded-2xl border border-slate-200 bg-slate-50 px-3 py-2">
                      <ActivityIndicator size="small" color="#64748B" />
                      <Text className="text-xs text-slate-500">Thinking…</Text>
                    </View>
                  </View>
                ) : null}
              </ScrollView>

              <View className="flex-row items-end gap-2 border-t border-slate-200 bg-slate-50 p-2.5">
                <TextInput
                  value={input}
                  onChangeText={setInput}
                  placeholder={
                    modelReady ? "Ask about an issue…" : "Model not ready"
                  }
                  placeholderTextColor="#94A3B8"
                  editable={modelReady && !chatMut.isPending}
                  multiline
                  textAlignVertical="top"
                  className="min-h-[44px] max-h-24 flex-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900"
                  blurOnSubmit={false}
                  onKeyPress={(e) => {
                    if (
                      e.nativeEvent.key === "Enter" &&
                      !(e.nativeEvent as { shiftKey?: boolean }).shiftKey
                    ) {
                      send();
                    }
                  }}
                />
                <AppButton
                  size="sm"
                  fullWidth={false}
                  iconOnly
                  leftIcon="send"
                  disabled={!input.trim() || !modelReady || chatMut.isPending}
                  loading={chatMut.isPending}
                  onPress={send}
                  accessibilityLabel="Send"
                />
              </View>
            </View>
          ) : null}

      {sidebarMode ? (
        <DashboardShortcuts
          trigger="none"
          open={shortcutsOpen}
          onOpenChange={setShortcutsOpen}
        />
      ) : null}

      {pos ? (
          <View
            onLayout={onFabLayout}
            pointerEvents="box-none"
            style={{
              position: "absolute",
              left: pos.x,
              top: pos.y,
              height: FAB_H,
              width: dynamicFabW,
              flexDirection: sidebarMode ? "column" : "row",
              alignItems: "center",
              justifyContent: "center",
              borderRadius: sidebarMode ? 28 : 0,
              backgroundColor: sidebarMode ? "rgba(255,255,255,0.92)" : "transparent",
              borderWidth: sidebarMode ? 1 : 0,
              borderColor: sidebarMode ? "#E2E8F0" : "transparent",
              paddingVertical: sidebarMode ? 5 : 0,
              shadowColor: sidebarMode ? "#000" : "transparent",
              shadowOpacity: sidebarMode ? 0.1 : 0,
              shadowRadius: sidebarMode ? 8 : 0,
              shadowOffset: { width: 0, height: 3 },
              elevation: sidebarMode ? 8 : 0,
            }}
          >
            {sidebarMode ? (
              <>
                {menuOpen ? (
                  <View
                    style={{
                      position: "absolute",
                      right: PLUS_SIZE + 10,
                      bottom: 0,
                      minWidth: 152,
                    }}
                    className="rounded-2xl border border-slate-200 bg-white p-2"
                  >
                    <Pressable
                      className="flex-row items-center gap-2 rounded-xl px-3 py-2.5"
                      onPress={() => {
                        setMenuOpen(false);
                        setOpen(true);
                      }}
                    >
                      <AppIcon
                        name="chatbubble-ellipses-outline"
                        size={18}
                        color="#453956"
                      />
                      <Text className="text-sm font-semibold text-slate-800">
                        Ask AI
                      </Text>
                    </Pressable>
                    <Pressable
                      className="mt-1 flex-row items-center gap-2 rounded-xl px-3 py-2.5"
                      onPress={() => {
                        setMenuOpen(false);
                        setShortcutsOpen(true);
                      }}
                    >
                      <AppIcon name="add" size={18} color="#453956" />
                      <Text className="text-sm font-semibold text-slate-800">
                        Shortcuts
                      </Text>
                    </Pressable>
                  </View>
                ) : null}
                <View
                  {...sidebarFabPan.panHandlers}
                  accessibilityRole="button"
                  accessibilityLabel="Open actions menu"
                  style={{
                    height: PLUS_SIZE,
                    width: PLUS_SIZE,
                    alignItems: "center",
                    justifyContent: "center",
                    borderRadius: PLUS_SIZE / 2,
                    backgroundColor: "#453956",
                    shadowColor: "#000",
                    shadowOpacity: 0.16,
                    shadowRadius: 8,
                    shadowOffset: { width: 0, height: 3 },
                    elevation: 6,
                  }}
                >
                  <AppIcon
                    name={menuOpen ? "close" : "menu-outline"}
                    size={20}
                    color="#fff"
                  />
                </View>
              </>
            ) : (
              <>
                <DashboardShortcuts />
                <Pressable
                  {...fabPan.panHandlers}
                  accessibilityRole="button"
                  accessibilityLabel={
                    open ? "Close Ask Task AI" : "Open Ask Task AI"
                  }
                  style={{
                    marginLeft: CLUSTER_GAP,
                    height: FAB_H,
                    width: askW,
                    flexDirection: "row",
                    alignItems: "center",
                    justifyContent: "center",
                    borderRadius: PLUS_SIZE / 2,
                    backgroundColor: "#453956",
                    paddingHorizontal: compactUi ? 12 : 16,
                    shadowColor: "#000",
                    shadowOpacity: 0.16,
                    shadowRadius: 8,
                    shadowOffset: { width: 0, height: 3 },
                    elevation: 6,
                  }}
                  onPress={() => setOpen((v) => !v)}
                >
                  <AppIcon
                    name={open ? "close" : "chatbubble-ellipses-outline"}
                    size={20}
                    color="#fff"
                  />
                  <Text
                    className="text-sm font-semibold text-white"
                    style={{ marginLeft: 8 }}
                    numberOfLines={1}
                  >
                    {open ? "Close" : compactUi ? "Ask" : "Ask AI"}
                  </Text>
                </Pressable>
              </>
            )}
          </View>
      ) : null}
    </View>
  );
}
