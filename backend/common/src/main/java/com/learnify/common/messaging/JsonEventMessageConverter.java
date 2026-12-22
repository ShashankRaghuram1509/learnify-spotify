package com.learnify.common.messaging;

import java.lang.reflect.Type;
import org.springframework.amqp.core.Message;
import org.springframework.amqp.core.MessageProperties;
import org.springframework.amqp.support.converter.MessageConversionException;
import org.springframework.amqp.support.converter.MessageConverter;
import tools.jackson.databind.json.JsonMapper;

/**
 * JSON message converter for domain events. The target type comes from the listener method's parameter,
 * or from the type header, which is only trusted for classes in the shared events package.
 */
public class JsonEventMessageConverter implements MessageConverter {

    static final String TYPE_HEADER = "__TypeId__";
    private static final String TRUSTED_PACKAGE = "com.learnify.common.events.";

    private final JsonMapper mapper;

    public JsonEventMessageConverter(JsonMapper mapper) {
        this.mapper = mapper;
    }

    @Override
    public Message toMessage(Object object, MessageProperties properties) {
        try {
            byte[] body = mapper.writeValueAsBytes(object);
            properties.setContentType(MessageProperties.CONTENT_TYPE_JSON);
            properties.setContentEncoding("UTF-8");
            properties.setContentLength(body.length);
            properties.setHeader(TYPE_HEADER, object.getClass().getName());
            return new Message(body, properties);
        } catch (RuntimeException e) {
            throw new MessageConversionException("Could not serialize " + object.getClass().getName(), e);
        }
    }

    @Override
    public Object fromMessage(Message message) {
        MessageProperties properties = message.getMessageProperties();
        try {
            Type inferred = properties.getInferredArgumentType();
            if (inferred != null && inferred != Object.class) {
                return mapper.readValue(message.getBody(), mapper.getTypeFactory().constructType(inferred));
            }
            Object typeId = properties.getHeaders().get(TYPE_HEADER);
            if (typeId instanceof String className && className.startsWith(TRUSTED_PACKAGE)) {
                return mapper.readValue(message.getBody(), Class.forName(className));
            }
        } catch (ClassNotFoundException | RuntimeException e) {
            throw new MessageConversionException("Could not read event message", e);
        }
        throw new MessageConversionException("Cannot determine the event type of the message");
    }
}
