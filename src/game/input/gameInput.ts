import { useGameStore } from '@/store/gameStore';
import { mapMessage } from '@/content/storyVoice';
import { isNativeInteractiveTarget } from '@/utils/domEvents';
import { EventBridge } from '../EventBridge';
import { InputActionRouter, type GameInputAction, type InputActionContext } from './InputActionRouter';
import { TransitionGuard } from './TransitionGuard';

export const transitionGuard = new TransitionGuard({ cooldownMs: 350 });
export const inputActionRouter = new InputActionRouter({ transitionGuard });

export function getInputActionContext(now = Date.now()): InputActionContext {
  const state = useGameStore.getState();

  return {
    phase: state.session.gamePhase,
    hasAreaMap: state.session.hasAreaMap,
    utilityOpen: state.session.activeUtility !== null,
    now,
  };
}

export function dispatchGameInputAction(action: GameInputAction, code?: string): boolean {
  if (action === 'openSettings') {
    useGameStore.getState().actions.openSettings();
    return true;
  }

  if (action === 'openHowToPlay') {
    useGameStore.getState().actions.openHowToPlay();
    return true;
  }

  if (action === 'openInventory') {
    useGameStore.getState().actions.openInventory();
    return true;
  }

  if (action === 'openArchive') {
    useGameStore.getState().actions.openArchive();
    return true;
  }

  if (action === 'beamDown') {
    useGameStore.getState().actions.openMissionPicker();
    return true;
  }

  if (action === 'openMap') {
    const { actions, session } = useGameStore.getState();
    if (!session.hasAreaMap) {
      actions.openDialogue([mapMessage('missing')]);
    } else {
      actions.openMap();
    }
    return true;
  }

  if (action === 'closeMap') {
    useGameStore.getState().actions.closeMap();
    return true;
  }

  EventBridge.emit('input-action', { action, code });
  return true;
}

export function handleKeyboardInput(event: KeyboardEvent): boolean {
  if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey) return false;
  const context = getInputActionContext();
  if (event.key === 'Escape' && !context.utilityOpen && (context.phase === 'exploring' || context.phase === 'ship')) {
    EventBridge.emit('cancel-walk');
    return true;
  }
  if (isNativeInteractiveTarget(event.target)) return false;
  if (useGameStore.getState().session.launchGateOpen) return false;

  const action = inputActionRouter.actionFromKeyboard(event, context);
  if (!action) return false;

  event.preventDefault();
  return dispatchGameInputAction(action, event.code);
}
