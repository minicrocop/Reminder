import { Text, VStack } from '@expo/ui/swift-ui';
import { containerBackground, font, foregroundStyle, widgetURL } from '@expo/ui/swift-ui/modifiers';
import { createWidget } from 'expo-widgets';
import { PlatformColor } from 'react-native';

const CreateReminderWidget = () => {
  'widget';
  return (
    <VStack
      modifiers={[
        containerBackground(PlatformColor('systemBackground'), 'widget'),
        widgetURL('reminders://create'),
      ]}>
      <Text modifiers={[font({ weight: 'bold', size: 18 }), foregroundStyle('#1f6feb')]}>New reminder</Text>
      <Text>Tap to create</Text>
    </VStack>
  );
};

export default createWidget('CreateReminderWidget', CreateReminderWidget, {});
