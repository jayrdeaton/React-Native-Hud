// Real @rific/toaster draws its cards through gesture-handler and reanimated, neither of which runs under jsdom, and throws without its
// provider - mocked to the two hooks UpdateToast reads. A test that needs the toasts themselves gives useToast a list of its own.
export const useToast = jest.fn(() => ({ dismiss: jest.fn(), info: jest.fn(), toasts: [] as { id: string; onPress: (() => void) | null }[] }))

export const useUpdateErrorToast = jest.fn(() => jest.fn())
