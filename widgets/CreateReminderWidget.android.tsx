import { Column, Text } from '@expo/ui/jetpack-compose';
import { fillMaxSize, openURL, paddingAll } from '@expo/ui/jetpack-compose/modifiers';
import { createWidget } from 'expo-widgets';

const CreateReminderWidget = () => {
  'widget';
  return (
    <Column modifiers={[fillMaxSize(), paddingAll(16), openURL('reminders://create')]}>
      <Text color="#1f6feb" style={{ fontSize: 18, fontWeight: 'bold' }}>
        New reminder
      </Text>
      <Text>Tap to create</Text>
    </Column>
  );
};

export default createWidget('CreateReminderWidget', CreateReminderWidget, {});
