#include <cstdint>
#include <string>
#include <vector>

#include <ArduinoJson.h>
#include <unity.h>

#include "access/AccessStore.hpp"
#include "core/Config.hpp"
#include "core/GatewayApp.hpp"
#include "core/GatewayEvents.hpp"
#include "core/RestartButton.hpp"
#include "gate/GateController.hpp"
#include "gate/GateTypes.hpp"
#include "mqtt/HomeAssistantMqtt.hpp"
#include "web/ApiJson.hpp"
#include "wiegand/WiegandDecoder.hpp"

using namespace gateway;

namespace {

int popcount(std::uint64_t v) {
    int c = 0;
    while (v != 0) {
        c += static_cast<int>(v & 1U);
        v >>= 1U;
    }
    return c;
}

std::uint64_t makeWiegand26(std::uint8_t facility, std::uint16_t card) {
    const std::uint32_t data = (static_cast<std::uint32_t>(facility) << 16U) | card;
    const std::uint32_t upper12 = (data >> 12U) & 0xFFFU;
    const std::uint32_t lower12 = data & 0xFFFU;
    const std::uint64_t even_p = (popcount(upper12) % 2 == 0) ? 0ULL : 1ULL;
    const std::uint64_t odd_p = (popcount(lower12) % 2 == 1) ? 0ULL : 1ULL;
    return (even_p << 25U) | (static_cast<std::uint64_t>(data) << 1U) | odd_p;
}

void feedBits(wiegand::WiegandDecoder& dec, std::uint64_t raw, std::uint8_t bits, std::uint64_t start_us) {
    for (int i = bits - 1; i >= 0; --i) {
        const auto bit = static_cast<std::uint8_t>((raw >> static_cast<unsigned>(i)) & 1ULL);
        dec.onBit(bit, start_us + static_cast<std::uint64_t>((bits - 1 - i) * 2000));
    }
    dec.tick(start_us + static_cast<std::uint64_t>(bits * 2000) + wiegand::WiegandDecoder::kFrameGapUs + 100);
}

}  // namespace

void setUp() {}
void tearDown() {}

void test_wiegand_26_valid_and_bad_parity() {
    wiegand::WiegandDecoder dec;
    std::vector<wiegand::WiegandEvent> events;
    dec.setCallback([&](const wiegand::WiegandEvent& ev) { events.push_back(ev); });

    const std::uint64_t frame = makeWiegand26(42, 12345);
    feedBits(dec, frame, 26, 1000);
    TEST_ASSERT_EQUAL(1, events.size());
    TEST_ASSERT_EQUAL(wiegand::WiegandEvent::Kind::Card, events[0].kind);
    TEST_ASSERT_TRUE(events[0].parity_ok);
    TEST_ASSERT_EQUAL_UINT32(42, events[0].facility);
    TEST_ASSERT_EQUAL_UINT32(12345, events[0].card_number);

    // Flip LSB parity bit -> BadParity
    feedBits(dec, frame ^ 1ULL, 26, 500000);
    TEST_ASSERT_EQUAL(2, events.size());
    TEST_ASSERT_EQUAL(wiegand::WiegandEvent::Kind::BadParity, events[1].kind);
    TEST_ASSERT_FALSE(events[1].parity_ok);
}

void test_wiegand_uhf_58bit_and_keypad_pin() {
    wiegand::WiegandDecoder dec;
    std::vector<wiegand::WiegandEvent> events;
    dec.setCallback([&](const wiegand::WiegandEvent& ev) { events.push_back(ev); });

    feedBits(dec, 0x03AABBCCDDEEFF11ULL, 58, 1000);
    TEST_ASSERT_EQUAL(1, events.size());
    TEST_ASSERT_EQUAL(wiegand::WiegandEvent::Kind::Card, events[0].kind);
    TEST_ASSERT_EQUAL(58, events[0].bits);
    TEST_ASSERT_EQUAL_STRING("3AABBCCDDEEFF11", events[0].code.c_str());

    // Keypad: 1, 2, * (clear), 4, 5, 6, 7, # (submit)
    std::uint64_t t = 1000000;
    const std::uint8_t keys[] = {1, 2, 10, 4, 5, 6, 7, 11};
    for (std::uint8_t k : keys) {
        feedBits(dec, k, 4, t);
        t += 200000;
    }
    const wiegand::WiegandEvent& last = events.back();
    TEST_ASSERT_EQUAL(wiegand::WiegandEvent::Kind::Pin, last.kind);
    TEST_ASSERT_EQUAL_STRING("4567", last.code.c_str());
}

void test_access_store_crud_and_json_roundtrip() {
    access::AccessStore store;
    TEST_ASSERT_TRUE(
        store.upsertUser({0, "Alice", "2764857", "4567", true, access::RelayTarget::Primary, 0}));
    TEST_ASSERT_TRUE(
        store.upsertUser({0, "Courier", "999111", "", true, access::RelayTarget::Pedestrian, 0}));
    TEST_ASSERT_TRUE(
        store.upsertUser({0, "Blocked", "555555", "0000", false, access::RelayTarget::Primary, 0}));

    auto m1 = store.authorizeCard("2764857");
    TEST_ASSERT_TRUE(m1.granted);
    TEST_ASSERT_EQUAL_STRING("Alice", m1.user_name.c_str());
    TEST_ASSERT_EQUAL(access::RelayTarget::Primary, m1.target);

    auto m2 = store.authorizePin("4567");
    TEST_ASSERT_TRUE(m2.granted);

    auto m_blocked = store.authorizeCard("555555");
    TEST_ASSERT_FALSE(m_blocked.granted);

    const std::string saved = store.serializeUsersJson();
    access::AccessStore restored;
    TEST_ASSERT_TRUE(restored.deserializeUsersJson(saved));
    TEST_ASSERT_EQUAL(3, restored.users().size());
    TEST_ASSERT_TRUE(restored.authorizeCard("999111").granted);
    TEST_ASSERT_EQUAL(access::RelayTarget::Pedestrian, restored.authorizeCard("999111").target);
}

void test_roger_b70_sc_state_decoder_and_relays() {
    gate::GateController gate;
    core::RelayConfig rcfg;
    rcfg.mode = core::DeviceMode::GateDual;
    rcfg.relay1_pulse_ms = 500;
    rcfg.relay2_pulse_ms = 500;
    core::SensorConfig scfg;
    scfg.mode = core::SensorMode::RogerB70;
    scfg.sc_blink_timeout_ms = 2000;
    core::ReaderConfig rdcfg;
    gate.configure(rcfg, scfg, rdcfg);

    // Steady 0V -> Closed
    gate.updateInputs({false, false, false}, 100);
    TEST_ASSERT_EQUAL(gate::GateState::Closed, gate.state());

    // Command Open -> Relay 1 pulses for 500ms
    gate.executeCommand(gate::GateCommand::Open, 1000);
    TEST_ASSERT_TRUE(gate.relayOutputs().relay1);
    TEST_ASSERT_FALSE(gate.relayOutputs().relay2);
    gate.tick(1501);
    TEST_ASSERT_FALSE(gate.relayOutputs().relay1);

    // +SC starts blinking -> Opening
    gate.updateInputs({true, false, false}, 1600);
    TEST_ASSERT_EQUAL(gate::GateState::Opening, gate.state());
    gate.updateInputs({false, false, false}, 2100);
    TEST_ASSERT_EQUAL(gate::GateState::Opening, gate.state());
    gate.updateInputs({true, false, false}, 2600);
    TEST_ASSERT_EQUAL(gate::GateState::Opening, gate.state());

    // +SC remains steady ON > 2000ms -> Open
    gate.tick(4700);
    TEST_ASSERT_EQUAL(gate::GateState::Open, gate.state());

    // TriggerPrimary while Open in GateDual -> Relay 2 (Close)
    gate.executeCommand(gate::GateCommand::TriggerPrimary, 5000);
    TEST_ASSERT_FALSE(gate.relayOutputs().relay1);
    TEST_ASSERT_TRUE(gate.relayOutputs().relay2);
}

gate::GateController dualRelayGate(bool exit_button_pedestrian, bool open = false) {
    core::RelayConfig relay;
    relay.mode = core::DeviceMode::GateDual;  // relay 2 is wired to the motor's close input
    core::SensorConfig sensor;
    sensor.mode = core::SensorMode::RogerB70;
    sensor.in3_pedestrian = exit_button_pedestrian;
    gate::GateController gate;
    gate.configure(relay, sensor, {});
    gate.updateInputs({open, false, false}, 100);
    return gate;
}

void test_pedestrian_targets_act_as_normal_ones_on_a_dual_relay_gate() {
    gate::GateController commanded = dualRelayGate(false);
    commanded.executeCommand(gate::GateCommand::Pedestrian, 1000);
    TEST_ASSERT_FALSE(commanded.relayOutputs().relay1);
    TEST_ASSERT_FALSE(commanded.relayOutputs().relay2);

    for (const auto target : {access::RelayTarget::Pedestrian, access::RelayTarget::Both}) {
        gate::GateController user = dualRelayGate(false);
        user.executeAccessTarget(target, 1000);
        TEST_ASSERT_TRUE(user.relayOutputs().relay1);
        TEST_ASSERT_FALSE(user.relayOutputs().relay2);
    }

    gate::GateController exit_button = dualRelayGate(true);
    exit_button.updateInputs({false, false, true}, 1000);
    TEST_ASSERT_TRUE(exit_button.relayOutputs().relay1);
    TEST_ASSERT_FALSE(exit_button.relayOutputs().relay2);

    gate::GateController open_gate = dualRelayGate(false, true);
    TEST_ASSERT_EQUAL(gate::GateState::Open, open_gate.state());
    open_gate.executeCommand(gate::GateCommand::Pedestrian, 1000);
    TEST_ASSERT_FALSE(open_gate.relayOutputs().relay2);
    open_gate.executeAccessTarget(access::RelayTarget::Pedestrian, 1000);
    TEST_ASSERT_FALSE(open_gate.relayOutputs().relay1);
    TEST_ASSERT_TRUE(open_gate.relayOutputs().relay2);
}

void test_home_assistant_offers_only_commands_that_work() {
    const mqtt::HomeAssistantMqtt ha;
    const auto payload_of = [&ha](core::DeviceMode mode, const std::string& object) {
        core::DeviceConfig cfg;
        cfg.relay.mode = mode;
        for (const auto& msg : ha.buildDiscovery(cfg, "wg_aabbcc", "1.0.0")) {
            if (msg.topic.find("/" + object + "/config") != std::string::npos) {
                return msg.payload;
            }
        }
        return std::string("missing");
    };
    // An empty retained payload removes the button that another mode published earlier.
    TEST_ASSERT_EQUAL_STRING("", payload_of(core::DeviceMode::GateDual, "pedestrian").c_str());
    TEST_ASSERT_TRUE(payload_of(core::DeviceMode::GatePulse, "pedestrian").find("PED") != std::string::npos);
    TEST_ASSERT_TRUE(payload_of(core::DeviceMode::GateDual, "gate").find("\"payload_stop\":null") !=
                     std::string::npos);
    TEST_ASSERT_TRUE(payload_of(core::DeviceMode::GatePulse, "gate").find("\"payload_stop\":\"STOP\"") !=
                     std::string::npos);
}

void test_dual_limit_fault_and_rex() {
    gate::GateController gate;
    core::RelayConfig rcfg;
    rcfg.mode = core::DeviceMode::GatePulse;
    core::SensorConfig scfg;
    scfg.mode = core::SensorMode::DualLimit;
    scfg.in3_enabled = true;
    scfg.in3_pedestrian = true;
    gate.configure(rcfg, scfg, {});

    // IN1=Closed, IN2=Open both active -> Fault
    gate.updateInputs({true, true, false}, 100);
    TEST_ASSERT_EQUAL(gate::GateState::Fault, gate.state());

    // IN3 rising edge -> pedestrian pulse on Relay 2
    gate.updateInputs({true, false, true}, 200);
    TEST_ASSERT_EQUAL(gate::GateState::Closed, gate.state());
    TEST_ASSERT_TRUE(gate.relayOutputs().relay2);
}

void test_ha_mqtt_discovery_and_gateway_app() {
    class MockPublisher final : public core::IMqttPublisher {
    public:
        void publishMqtt(const mqtt::MqttMessage& msg) override { messages.push_back(msg); }
        std::vector<mqtt::MqttMessage> messages;
    };

    class MockObserver final : public core::IGatewayObserver {
    public:
        void onAccessDecision(bool g, const std::string& /*source*/, const std::string& /*user*/,
                              const std::string& /*code*/, std::uint64_t /*now_ms*/) override {
            ++decisions;
            last_granted = g;
        }
        void onUsersChanged() override { ++users_changed; }
        void onGateStateChanged(gate::GateState /*prev*/, gate::GateState next,
                                std::uint64_t /*now_ms*/) override {
            last_state = next;
        }
        int decisions{0};
        bool last_granted{false};
        int users_changed{0};
        gate::GateState last_state{gate::GateState::Unknown};
    };

    core::GatewayApp app;
    MockPublisher pub;
    MockObserver obs;
    app.setMqttPublisher(&pub);
    app.addObserver(&obs);
    app.store().upsertUser({0, "Valentinas", "2764857", "1234", true, access::RelayTarget::Primary, 0});

    const std::uint64_t raw = makeWiegand26(42, 12345);  // payload = (42<<16)|12345 = 2764857
    for (int i = 25; i >= 0; --i) {
        app.onWiegandBit(static_cast<std::uint8_t>((raw >> static_cast<unsigned>(i)) & 1ULL),
                         static_cast<std::uint64_t>((25 - i) * 2000));
    }
    app.tick(100, 100000);
    TEST_ASSERT_TRUE(app.gate().relayOutputs().relay1);
    TEST_ASSERT_EQUAL_STRING("Valentinas", app.lastUser().c_str());
    TEST_ASSERT_EQUAL(1, obs.decisions);
    TEST_ASSERT_TRUE(obs.last_granted);
    TEST_ASSERT_EQUAL(1, obs.users_changed);
    TEST_ASSERT_EQUAL(1, pub.messages.size());

    // Denied card triggers observer with granted=false and no user mutation
    const std::uint64_t unknown = makeWiegand26(7, 999);
    for (int i = 25; i >= 0; --i) {
        app.onWiegandBit(static_cast<std::uint8_t>((unknown >> static_cast<unsigned>(i)) & 1ULL),
                         static_cast<std::uint64_t>(500000 + (25 - i) * 2000));
    }
    app.tick(600, 600000);
    TEST_ASSERT_EQUAL(2, obs.decisions);
    TEST_ASSERT_FALSE(obs.last_granted);
    TEST_ASSERT_EQUAL(1, obs.users_changed);
    TEST_ASSERT_EQUAL(2, pub.messages.size());
    TEST_ASSERT_FALSE(app.store().lastUnknownCode().empty());

    const auto msgs = app.haMqtt().buildDiscovery(app.config(), "wg_aabbcc", "1.0.0");
    TEST_ASSERT_EQUAL(5, msgs.size());
    TEST_ASSERT_TRUE(msgs[0].topic.find("/cover/") != std::string::npos);

    core::DeviceConfig patched = app.config();
    TEST_ASSERT_TRUE(web::ApiJson::applyConfigPatch(
        "{\"relay\":{\"mode\":\"door\"},\"sensor\":{\"mode\":\"dual_limit\"}}", patched));
    TEST_ASSERT_EQUAL(core::DeviceMode::Door, patched.relay.mode);
    TEST_ASSERT_EQUAL(core::SensorMode::DualLimit, patched.sensor.mode);
}

void test_restart_button_and_door_hold_open() {
    core::RestartButton btn;
    TEST_ASSERT_EQUAL(core::ButtonAction::None, btn.poll(true, 100));
    TEST_ASSERT_EQUAL(core::ButtonAction::None, btn.poll(false, 120));  // glitch < 50ms

    TEST_ASSERT_EQUAL(core::ButtonAction::None, btn.poll(true, 1000));
    TEST_ASSERT_EQUAL(core::ButtonAction::Restart, btn.poll(false, 1200));

    TEST_ASSERT_EQUAL(core::ButtonAction::None, btn.poll(true, 2000));
    TEST_ASSERT_EQUAL(core::ButtonAction::SetupPortal, btn.poll(false, 7000));

    TEST_ASSERT_EQUAL(core::ButtonAction::None, btn.poll(true, 10000));
    TEST_ASSERT_EQUAL(core::ButtonAction::FactoryReset, btn.poll(false, 20500));

    TEST_ASSERT_EQUAL(gate::GateCommand::Open, *gate::parseGateCommand("OPEN"));
    TEST_ASSERT_EQUAL(gate::GateCommand::Pedestrian, *gate::parseGateCommand("ped"));
    TEST_ASSERT_FALSE(gate::parseGateCommand("unknown").has_value());

    gate::GateController door;
    core::RelayConfig rcfg;
    rcfg.mode = core::DeviceMode::Door;
    rcfg.relay1_hold_open = true;
    core::SensorConfig scfg;
    scfg.mode = core::SensorMode::TimerFallback;
    door.configure(rcfg, scfg, {});

    door.executeCommand(gate::GateCommand::Unlock, 100);
    TEST_ASSERT_TRUE(door.holdOpenActive());
    TEST_ASSERT_TRUE(door.relayOutputs().relay1);
    door.executeCommand(gate::GateCommand::Lock, 200);
    TEST_ASSERT_FALSE(door.holdOpenActive());
    TEST_ASSERT_FALSE(door.relayOutputs().relay1);
}

void test_antenna_auto_selection_and_json() {
    // Explicit overrides
    TEST_ASSERT_FALSE(core::selectExternalAntenna(core::AntennaMode::Internal, -40, -70));
    TEST_ASSERT_TRUE(core::selectExternalAntenna(core::AntennaMode::External, -90, -50));

    // Auto: unplugged external antenna drops ~25 dB -> falls back to internal
    TEST_ASSERT_FALSE(core::selectExternalAntenna(core::AntennaMode::Auto, -82, -55));
    // Auto: external antenna connected & stronger (or within 2 dB) -> picks external
    TEST_ASSERT_TRUE(core::selectExternalAntenna(core::AntennaMode::Auto, -50, -64));
    TEST_ASSERT_TRUE(core::selectExternalAntenna(core::AntennaMode::Auto, -56, -55));
    // Auto: neither sees SSID -> safe fallback to internal
    TEST_ASSERT_FALSE(core::selectExternalAntenna(core::AntennaMode::Auto, std::nullopt, std::nullopt));
    // Auto: only external sees SSID -> picks external
    TEST_ASSERT_TRUE(core::selectExternalAntenna(core::AntennaMode::Auto, -72, std::nullopt));

    core::DeviceConfig cfg;
    TEST_ASSERT_TRUE(web::ApiJson::applyConfigPatch("{\"wifi\":{\"antenna\":\"external\"}}", cfg));
    TEST_ASSERT_EQUAL(core::AntennaMode::External, cfg.wifi.antenna);
    const std::string json = web::ApiJson::buildConfig(cfg);
    TEST_ASSERT_TRUE(json.find("\"antenna\":\"external\"") != std::string::npos);
}

void test_uhf_open_only_and_card_cooldown() {
    core::GatewayApp app;
    core::DeviceConfig cfg = app.config();
    cfg.relay.mode = core::DeviceMode::GateDual;
    cfg.relay.relay1_pulse_ms = 500;
    cfg.relay.relay2_pulse_ms = 500;
    cfg.sensor.mode = core::SensorMode::SingleReed;
    cfg.reader.card_action = core::CardActionMode::Toggle;
    cfg.reader.card_cooldown_ms = 15000;
    app.applyConfig(cfg);

    app.store().upsertUser({0, "Car A", "2764857", "1234", true, access::RelayTarget::Primary, 0});
    app.store().upsertUser({0, "Car B", "999111", "", true, access::RelayTarget::Primary, 0});

    // Gate closed -> Car A opens
    app.onInputs({true, false, false}, 100);
    app.onWiegandEvent({wiegand::WiegandEvent::Kind::Card, 26, 0, "2764857", 42, 12345, true}, 1000);
    TEST_ASSERT_TRUE(app.gate().relayOutputs().relay1);
    TEST_ASSERT_FALSE(app.gate().relayOutputs().relay2);
    TEST_ASSERT_EQUAL_UINT32(1, app.store().findById(1)->hits);

    app.tick(1600, 1600000);
    app.onInputs({false, false, false}, 2000);  // Gate is now Open
    TEST_ASSERT_EQUAL(gate::GateState::Open, app.gate().state());

    // Duplicate Car A inside 15s cooldown -> ignored (does not close)
    app.onWiegandEvent({wiegand::WiegandEvent::Kind::Card, 26, 0, "2764857", 42, 12345, true}, 5000);
    TEST_ASSERT_FALSE(app.gate().relayOutputs().relay1);
    TEST_ASSERT_FALSE(app.gate().relayOutputs().relay2);
    TEST_ASSERT_EQUAL_UINT32(1, app.store().findById(1)->hits);

    // Different card B is not blocked by Car A's cooldown -> toggles Close
    app.onWiegandEvent({wiegand::WiegandEvent::Kind::Card, 26, 0, "999111", 1, 1, true}, 6000);
    TEST_ASSERT_TRUE(app.gate().relayOutputs().relay2);
    app.tick(6600, 6600000);

    // Past cooldown in Toggle mode -> Car A toggles Close while Open
    app.onWiegandEvent({wiegand::WiegandEvent::Kind::Card, 26, 0, "2764857", 42, 12345, true}, 22000);
    TEST_ASSERT_TRUE(app.gate().relayOutputs().relay2);
    app.tick(22600, 22600000);

    // Switch to OpenOnly with 5s cooldown
    cfg.reader.card_action = core::CardActionMode::OpenOnly;
    cfg.reader.card_cooldown_ms = 5000;
    app.applyConfig(cfg);

    app.onInputs({true, false, false}, 30000);  // Closed
    app.onWiegandEvent({wiegand::WiegandEvent::Kind::Card, 26, 0, "2764857", 42, 12345, true}, 31000);
    TEST_ASSERT_TRUE(app.gate().relayOutputs().relay1);
    TEST_ASSERT_EQUAL_UINT32(3, app.store().findById(1)->hits);
    app.tick(31600, 31600000);

    app.onInputs({false, false, false}, 32000);  // Open
    // Even well past 5s cooldown, OpenOnly suppresses closing/re-pulsing while Open
    app.onWiegandEvent({wiegand::WiegandEvent::Kind::Card, 26, 0, "2764857", 42, 12345, true}, 45000);
    TEST_ASSERT_FALSE(app.gate().relayOutputs().relay1);
    TEST_ASSERT_FALSE(app.gate().relayOutputs().relay2);
    TEST_ASSERT_EQUAL_UINT32(3, app.store().findById(1)->hits);

    // TimerFallback + GateDual + OpenOnly: pulses Open (R1), never Close (R2), after cooldown
    cfg.sensor.mode = core::SensorMode::TimerFallback;
    cfg.relay.travel_time_ms = 5000;
    app.applyConfig(cfg);
    app.onWiegandEvent({wiegand::WiegandEvent::Kind::Card, 26, 0, "2764857", 42, 12345, true}, 60000);
    TEST_ASSERT_TRUE(app.gate().relayOutputs().relay1);
    TEST_ASSERT_FALSE(app.gate().relayOutputs().relay2);
    app.tick(60600, 60600000);

    // GatePulse + SingleReed + OpenOnly: never pulses PP while Open
    cfg.relay.mode = core::DeviceMode::GatePulse;
    cfg.sensor.mode = core::SensorMode::SingleReed;
    app.applyConfig(cfg);
    app.onInputs({false, false, false}, 70000);  // Open
    app.onWiegandEvent({wiegand::WiegandEvent::Kind::Card, 26, 0, "2764857", 42, 12345, true}, 75000);
    TEST_ASSERT_FALSE(app.gate().relayOutputs().relay1);

    // Config JSON patch & build round-trip
    core::DeviceConfig patched;
    TEST_ASSERT_TRUE(web::ApiJson::applyConfigPatch(
        "{\"reader\":{\"card_action\":\"open_only\",\"card_cooldown_ms\":15000}}", patched));
    TEST_ASSERT_EQUAL(core::CardActionMode::OpenOnly, patched.reader.card_action);
    TEST_ASSERT_EQUAL_UINT32(15000, patched.reader.card_cooldown_ms);
    const std::string cfg_json = web::ApiJson::buildConfig(patched);
    TEST_ASSERT_TRUE(cfg_json.find("\"card_action\":\"open_only\"") != std::string::npos);
    TEST_ASSERT_TRUE(cfg_json.find("\"card_cooldown_ms\":15000") != std::string::npos);
}

void test_api_json_contract_and_pin_masking() {
    core::GatewayApp app;
    core::DeviceConfig cfg = app.config();
    cfg.device_name = "Main Entry";
    cfg.wifi.ssid = "OfficeNet";
    cfg.wifi.password = "wifi-secret";
    cfg.wifi.hostname = "main-entry";
    cfg.mqtt.enabled = true;
    cfg.mqtt.host = "broker.local";
    cfg.mqtt.password = "mqtt-secret";
    cfg.relay.relay1_hold_open = true;
    cfg.sensor.in3_enabled = false;
    app.applyConfig(cfg);

    // Config build exposes password_set without leaking plaintext secrets
    const std::string cfg_str = web::ApiJson::buildConfig(app.config());
    TEST_ASSERT_TRUE(cfg_str.find("wifi-secret") == std::string::npos);
    TEST_ASSERT_TRUE(cfg_str.find("mqtt-secret") == std::string::npos);
    JsonDocument cfg_doc;
    TEST_ASSERT_TRUE(deserializeJson(cfg_doc, cfg_str) == DeserializationError::Ok);
    TEST_ASSERT_TRUE(cfg_doc["wifi"]["password_set"].as<bool>());
    TEST_ASSERT_TRUE(cfg_doc["mqtt"]["password_set"].as<bool>());

    // Empty password in patch preserves existing secret
    core::DeviceConfig patched = app.config();
    TEST_ASSERT_TRUE(web::ApiJson::applyConfigPatch(
        "{\"wifi\":{\"password\":\"\"},\"mqtt\":{\"password\":\"\"}}", patched));
    TEST_ASSERT_EQUAL_STRING("wifi-secret", patched.wifi.password.c_str());
    TEST_ASSERT_EQUAL_STRING("mqtt-secret", patched.mqtt.password.c_str());

    // User upsert requires at least card or pin
    access::UserEntry empty_user;
    TEST_ASSERT_FALSE(
        web::ApiJson::parseUserUpsert("{\"name\":\"Nobody\",\"card\":\"\",\"pin\":\"\"}", empty_user));
    access::UserEntry pin_user;
    TEST_ASSERT_TRUE(web::ApiJson::parseUserUpsert(
        "{\"name\":\"PinOnly\",\"card\":\"\",\"pin\":\"4321\",\"target\":\"pedestrian\"}", pin_user));
    TEST_ASSERT_EQUAL_STRING("PinOnly", pin_user.name.c_str());
    TEST_ASSERT_EQUAL(access::RelayTarget::Pedestrian, pin_user.target);
    TEST_ASSERT_TRUE(app.store().upsertUser(pin_user));

    // Keypad granted & denied events mask raw PIN digits in /api/events
    app.onWiegandEvent({wiegand::WiegandEvent::Kind::Pin, 4, 0, "4321", 0, 0, true}, 1000);
    app.onWiegandEvent({wiegand::WiegandEvent::Kind::Pin, 4, 0, "9876", 0, 0, true}, 2000);
    const std::string ev_str = web::ApiJson::buildEvents(app.store());
    TEST_ASSERT_TRUE(ev_str.find("4321") == std::string::npos);
    TEST_ASSERT_TRUE(ev_str.find("9876") == std::string::npos);
    JsonDocument ev_doc;
    TEST_ASSERT_TRUE(deserializeJson(ev_doc, ev_str) == DeserializationError::Ok);
    TEST_ASSERT_EQUAL_STRING("denied", ev_doc["events"][0]["type"].as<const char*>());
    TEST_ASSERT_EQUAL_STRING("keypad", ev_doc["events"][0]["source"].as<const char*>());
    TEST_ASSERT_EQUAL_STRING("PIN", ev_doc["events"][0]["code"].as<const char*>());
    TEST_ASSERT_EQUAL_STRING("granted", ev_doc["events"][1]["type"].as<const char*>());
    TEST_ASSERT_EQUAL_STRING("PinOnly", ev_doc["events"][1]["user"].as<const char*>());
    TEST_ASSERT_EQUAL_STRING("PIN", ev_doc["events"][1]["code"].as<const char*>());

    // Status payload includes all backend fields needed by UI and omits mock flag
    web::RuntimeStatus rt;
    rt.fw_version = "2026.12.09.0000";
    rt.uptime_ms = 42000;
    rt.vin_v = 24.12F;
    rt.wifi_connected = true;
    rt.ip = "10.0.0.15";
    rt.mac = "112233445566";
    rt.rssi_dbm = -58;
    rt.mqtt_connected = true;
    rt.active_antenna = "external";

    const std::string st_str = web::ApiJson::buildStatus(app.config(), rt, app.gate(), app.store());
    JsonDocument st_doc;
    TEST_ASSERT_TRUE(deserializeJson(st_doc, st_str) == DeserializationError::Ok);
    TEST_ASSERT_TRUE(st_doc["simulated"].isNull());
    TEST_ASSERT_EQUAL_STRING("Main Entry", st_doc["device_name"].as<const char*>());
    TEST_ASSERT_EQUAL_STRING("2026.12.09.0000", st_doc["fw_version"].as<const char*>());
    TEST_ASSERT_EQUAL_UINT64(42, st_doc["uptime_s"].as<std::uint64_t>());
    TEST_ASSERT_TRUE(st_doc["network"]["mqtt_enabled"].as<bool>());
    TEST_ASSERT_TRUE(st_doc["network"]["mqtt_connected"].as<bool>());
    TEST_ASSERT_EQUAL_STRING("main-entry", st_doc["network"]["hostname"].as<const char*>());
    TEST_ASSERT_EQUAL_STRING("external", st_doc["network"]["antenna"].as<const char*>());
    TEST_ASSERT_TRUE(st_doc["gate"]["relay1_hold_open"].as<bool>());
    TEST_ASSERT_FALSE(st_doc["gate"]["in3_enabled"].as<bool>());
    TEST_ASSERT_EQUAL_UINT32(1, st_doc["users_count"].as<std::uint32_t>());
}

int main() {
    UNITY_BEGIN();
    RUN_TEST(test_wiegand_26_valid_and_bad_parity);
    RUN_TEST(test_wiegand_uhf_58bit_and_keypad_pin);
    RUN_TEST(test_access_store_crud_and_json_roundtrip);
    RUN_TEST(test_roger_b70_sc_state_decoder_and_relays);
    RUN_TEST(test_dual_limit_fault_and_rex);
    RUN_TEST(test_pedestrian_targets_act_as_normal_ones_on_a_dual_relay_gate);
    RUN_TEST(test_home_assistant_offers_only_commands_that_work);
    RUN_TEST(test_ha_mqtt_discovery_and_gateway_app);
    RUN_TEST(test_restart_button_and_door_hold_open);
    RUN_TEST(test_antenna_auto_selection_and_json);
    RUN_TEST(test_uhf_open_only_and_card_cooldown);
    RUN_TEST(test_api_json_contract_and_pin_masking);
    return UNITY_END();
}
